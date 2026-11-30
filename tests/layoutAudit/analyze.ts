import type { Finding, LayoutNode, LayoutSnapshot, Rect, Severity } from './types';

export const MIN_OVERLAP_PX = 3;
export const TIGHT_GAP_PX = 4;
export const FLUSH_GAP_PX = 0.5;
export const MIN_LOSS_RATIO = 0.04;
export const HIDDEN_LOSS = 0.98;
const BACKDROP_SHARE = 0.5;
/** Hit targets below these sides (px) are flagged; 44/48 is the platform guidance. */
export const SMALL_TARGET_PX = 32;
export const TINY_TARGET_PX = 24;
const MAX_FINDINGS_PER_KIND = 60;

const SEVERITY_ORDER: Record<Severity, number> = { error: 0, warn: 1, info: 2 };

export function area(rect: Rect): number {
  return Math.max(0, rect.w) * Math.max(0, rect.h);
}

export function intersection(a: Rect, b: Rect): Rect | null {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const right = Math.min(a.x + a.w, b.x + b.w);
  const bottom = Math.min(a.y + a.h, b.y + b.h);
  if (right <= x || bottom <= y) {
    return null;
  }

  return { x, y, w: right - x, h: bottom - y };
}

export function compareSeverity(a: Severity, b: Severity): number {
  return SEVERITY_ORDER[a] - SEVERITY_ORDER[b];
}

export function worstSeverity(severities: Severity[]): Severity {
  return [...severities].sort(compareSeverity)[0] ?? 'info';
}

interface OverlapMeasure {
  ratio: number;
  contained: boolean;
  region: Rect;
}

export function measureOverlap(a: Rect[], b: Rect[]): OverlapMeasure | null {
  let best: OverlapMeasure | null = null;
  for (const first of a) {
    for (const second of b) {
      const region = intersection(first, second);
      if (!region || region.w < MIN_OVERLAP_PX || region.h < MIN_OVERLAP_PX) {
        continue;
      }

      const ratio = area(region) / Math.min(area(first), area(second));
      if (!best || ratio > best.ratio) {
        best = { ratio, contained: ratio >= 0.98, region };
      }
    }
  }

  return best;
}

function isRelated(a: LayoutNode, b: LayoutNode, byId: Map<number, LayoutNode>): boolean {
  const climbs = (from: LayoutNode, target: LayoutNode) => {
    let current: LayoutNode | undefined = from;
    while (current && current.parent !== null) {
      if (current.parent === target.id) {
        return true;
      }

      current = byId.get(current.parent);
    }

    return false;
  };

  return climbs(a, b) || climbs(b, a);
}

function isTouchable(node: LayoutNode): boolean {
  return node.kind === 'interactive' || node.kind === 'input';
}

function isBackdrop(node: LayoutNode, viewport: LayoutSnapshot['viewport']): boolean {
  if (node.kind !== 'interactive' && node.kind !== 'image') {
    return false;
  }

  const screen = viewport.width * viewport.height;
  return node.rects.some((rect) => area(rect) > screen * BACKDROP_SHARE);
}

function hitLayerIds(nodes: LayoutNode[]): Set<number> {
  const parents = new Set<number>();
  for (const node of nodes) {
    if (node.parent !== null) {
      parents.add(node.parent);
    }
  }

  return new Set(
    nodes
      .filter((node) => node.kind === 'interactive' && node.label === '' && !parents.has(node.id))
      .map((node) => node.id)
  );
}

function comparableRects(a: LayoutNode, b: LayoutNode): [Rect[], Rect[]] {
  return a.scrollContext === b.scrollContext ? [a.rects, b.rects] : [a.visible, b.visible];
}

function isChrome(node: LayoutNode): boolean {
  return node.scrollContext.startsWith('fixed:');
}

function isGlyph(node: LayoutNode): boolean {
  return node.kind === 'text' && node.label.length <= 2;
}

const ADORNMENT_MAX_PX = 56;

function isFieldAdornment(a: LayoutNode, b: LayoutNode, overlap: OverlapMeasure): boolean {
  const [field, control] = a.kind === 'input' ? [a, b] : [b, a];
  return (
    field.kind === 'input' &&
    control.kind === 'interactive' &&
    overlap.ratio >= 0.5 &&
    control.rects.every((rect) => rect.w <= ADORNMENT_MAX_PX && rect.h <= ADORNMENT_MAX_PX)
  );
}

function overlapSeverity(a: LayoutNode, b: LayoutNode, overlap: OverlapMeasure): Severity {
  if (a.kind === 'image' || b.kind === 'image') {
    return overlap.ratio >= 0.5 ? 'warn' : 'info';
  }

  if (isFieldAdornment(a, b, overlap)) {
    return 'info';
  }

  if ((isGlyph(a) && isTouchable(b)) || (isGlyph(b) && isTouchable(a))) {
    return 'info';
  }

  if (isTouchable(a) && isTouchable(b)) {
    return overlap.contained ? 'warn' : 'error';
  }

  if (isTouchable(a) || isTouchable(b)) {
    if (overlap.contained) {
      return 'info';
    }

    return overlap.ratio >= 0.2 ? 'error' : 'warn';
  }

  return overlap.ratio >= 0.15 ? 'error' : 'warn';
}

function describe(node: LayoutNode): string {
  const label = node.label ? `"${node.label}"` : `<${node.path.split(' > ').pop() ?? node.kind}>`;
  return `${node.kind} ${label}`;
}

function overlapFindings(snapshot: LayoutSnapshot, pass: AnalyzePass): Finding[] {
  const byId = new Map(snapshot.nodes.map((node) => [node.id, node]));
  const hitLayers = hitLayerIds(snapshot.nodes);
  const candidates = snapshot.nodes.filter(
    (node) =>
      !isBackdrop(node, snapshot.viewport) &&
      !hitLayers.has(node.id) &&
      (node.rects.length > 0 || node.visible.length > 0)
  );
  const findings: Finding[] = [];
  for (let i = 0; i < candidates.length; i++) {
    for (let j = i + 1; j < candidates.length; j++) {
      const a = candidates[i];
      const b = candidates[j];
      if (isRelated(a, b, byId)) {
        continue;
      }

      if (pass === 'top' && a.scrollContext !== b.scrollContext && !(isChrome(a) && isChrome(b))) {
        continue;
      }

      const [first, second] = comparableRects(a, b);
      const overlap = measureOverlap(first, second);
      if (!overlap) {
        continue;
      }

      findings.push({
        kind: 'overlap',
        severity: overlapSeverity(a, b, overlap),
        message: `${describe(a)} overlaps ${describe(b)} (${Math.round(overlap.ratio * 100)}% of the smaller)`,
        labels: [a.label, b.label],
        paths: [a.path, b.path],
        rects: [overlap.region],
        chrome: isChrome(a) && isChrome(b),
      });
    }
  }

  return findings;
}

function occlusionFindings(snapshot: LayoutSnapshot, pass: AnalyzePass): Finding[] {
  return snapshot.nodes
    .filter(
      (node) =>
        isTouchable(node) &&
        node.coveredBy !== null &&
        node.coveredShare >= 0.4 &&
        !isBackdrop(node, snapshot.viewport) &&
        !(pass === 'top' && node.coveredByFixed && !isChrome(node))
    )
    .map((node) => ({
      kind: 'occluded' as const,
      severity: node.coveredShare >= 0.6 ? ('error' as const) : ('warn' as const),
      message: `${describe(node)} is ${Math.round(node.coveredShare * 100)}% covered by ${node.coveredBy}`,
      labels: [node.label],
      paths: [node.path],
      rects: node.visible,
      chrome: isChrome(node),
    }));
}

function clippingFindings(snapshot: LayoutSnapshot): Finding[] {
  const findings: Finding[] = [];
  for (const node of snapshot.nodes) {
    if (node.lossRatio >= MIN_LOSS_RATIO && node.lossRatio < HIDDEN_LOSS) {
      findings.push({
        kind: 'clipped',
        severity: node.lossRatio >= 0.2 ? 'error' : 'warn',
        message: `${describe(node)} is ${Math.round(node.lossRatio * 100)}% cut off by a clipping parent`,
        labels: [node.label],
        paths: [node.path],
        rects: node.visible.length > 0 ? node.visible : node.rects,
        chrome: isChrome(node),
      });
      continue;
    }

    if ((node.spillsX || node.spillsY) && !node.truncated) {
      findings.push({
        kind: 'clipped',
        severity: 'warn',
        message: `${describe(node)} holds content ${node.spillsX ? 'wider' : 'taller'} than its box and hides the rest`,
        labels: [node.label],
        paths: [node.path],
        rects: node.visible.length > 0 ? node.visible : node.rects,
        chrome: isChrome(node),
      });
    }
  }

  return findings;
}

const MIN_ESCAPE_PX = 2;
const ESCAPE_ERROR_PX = 4;
const BADGE_MAX_PX = 24;

function escapeFindings(snapshot: LayoutSnapshot): Finding[] {
  const findings: Finding[] = [];
  for (const node of snapshot.nodes) {
    const escape = node.escapes;
    if (!escape || escape.by < MIN_ESCAPE_PX || node.visible.length === 0) {
      continue;
    }

    const rect = node.rects[0];
    const badge = rect.w <= BADGE_MAX_PX && rect.h <= BADGE_MAX_PX;
    let severity: Severity = 'warn';
    if (badge) {
      severity = 'info';
    } else if (node.kind !== 'text' && escape.by >= ESCAPE_ERROR_PX) {
      severity = 'error';
    }

    findings.push({
      kind: 'escaped',
      severity,
      message: `${describe(node)} reaches ${Math.round(escape.by)}px outside the surface it sits on (${escape.surface})`,
      labels: [node.label],
      paths: [node.path],
      rects: node.visible,
      chrome: isChrome(node),
    });
  }

  return findings;
}

function truncationFindings(snapshot: LayoutSnapshot): Finding[] {
  const byId = new Map(snapshot.nodes.map((node) => [node.id, node]));
  return snapshot.nodes
    .filter((node) => node.truncated)
    .map((node) => {
      const parent = node.parent === null ? undefined : byId.get(node.parent);
      const matters = (parent && isTouchable(parent)) || node.label.length <= 12;
      return {
        kind: 'truncated' as const,
        severity: matters ? ('warn' as const) : ('info' as const),
        message: `${describe(node)} is shortened with an ellipsis or line limit`,
        labels: [node.label],
        paths: [node.path],
        rects: node.visible.length > 0 ? node.visible : node.rects,
        chrome: isChrome(node),
      };
    });
}

function wordBreakFindings(snapshot: LayoutSnapshot): Finding[] {
  const byId = new Map(snapshot.nodes.map((node) => [node.id, node]));
  return snapshot.nodes
    .filter((node) => node.brokenWords.length > 0)
    .map((node) => {
      const parent = node.parent === null ? undefined : byId.get(node.parent);
      const onControl = parent !== undefined && isTouchable(parent);
      return {
        kind: 'word-break' as const,
        severity: onControl ? ('error' as const) : ('warn' as const),
        message: `${describe(node)} breaks ${node.brokenWords.map((word) => `"${word}"`).join(', ')} across lines`,
        labels: [node.label],
        paths: [node.path],
        rects: node.visible.length > 0 ? node.visible : node.rects,
        chrome: isChrome(node),
      };
    });
}

const PARKED_OFF_SCREEN_PX = 5000;

function isParkedOffScreen(node: LayoutNode, viewport: LayoutSnapshot['viewport']): boolean {
  return (
    node.rects.length > 0 &&
    node.rects.every(
      (rect) =>
        rect.x + rect.w < -PARKED_OFF_SCREEN_PX ||
        rect.y + rect.h < -PARKED_OFF_SCREEN_PX ||
        rect.x > viewport.width + PARKED_OFF_SCREEN_PX ||
        rect.y > viewport.height + PARKED_OFF_SCREEN_PX * 10
    )
  );
}

function pageFindings(snapshot: LayoutSnapshot): Finding[] {
  const findings: Finding[] = [];
  if (snapshot.documentWidth > snapshot.viewport.width + 1) {
    findings.push({
      kind: 'overflow-x',
      severity: 'error',
      message: `the page is ${snapshot.documentWidth}px wide in a ${snapshot.viewport.width}px viewport (scrolls sideways)`,
      labels: ['page'],
      paths: ['document'],
      rects: [],
    });
  }

  for (const node of snapshot.nodes) {
    if (!node.reachable && node.rects.length > 0 && !isParkedOffScreen(node, snapshot.viewport)) {
      findings.push({
        kind: 'unreachable',
        severity: 'error',
        message: `${describe(node)} is off screen and nothing scrolls it into view`,
        labels: [node.label],
        paths: [node.path],
        rects: node.rects,
        chrome: isChrome(node),
      });
    }
  }

  return findings;
}

function targetFindings(snapshot: LayoutSnapshot): Finding[] {
  const touchable = snapshot.nodes.filter(
    (node) => isTouchable(node) && node.visible.length > 0 && !isBackdrop(node, snapshot.viewport)
  );
  const byId = new Map(snapshot.nodes.map((node) => [node.id, node]));
  const findings: Finding[] = [];
  for (const node of touchable) {
    const rect = node.visible[0];
    const shortSide = Math.min(rect.w, rect.h);
    if (shortSide < SMALL_TARGET_PX) {
      findings.push({
        kind: 'small-target',
        severity: shortSide < TINY_TARGET_PX ? 'warn' : 'info',
        message: `${describe(node)} is ${Math.round(rect.w)}×${Math.round(rect.h)}px, below the touch size`,
        labels: [node.label],
        paths: [node.path],
        rects: [rect],
        chrome: isChrome(node),
      });
    }
  }

  for (let i = 0; i < touchable.length; i++) {
    for (let j = i + 1; j < touchable.length; j++) {
      const a = touchable[i];
      const b = touchable[j];
      if (a.scrollContext !== b.scrollContext || isRelated(a, b, byId)) {
        continue;
      }

      const gap = gapBetween(a.visible[0], b.visible[0]);
      if (gap !== null && gap >= FLUSH_GAP_PX && gap < TIGHT_GAP_PX) {
        findings.push({
          kind: 'tight-gap',
          severity: 'warn',
          message: `${describe(a)} and ${describe(b)} are ${Math.max(0, Math.round(gap))}px apart`,
          labels: [a.label, b.label],
          paths: [a.path, b.path],
          rects: [a.visible[0], b.visible[0]],
          chrome: isChrome(a) && isChrome(b),
        });
      }
    }
  }

  return findings;
}

function gapBetween(a: Rect, b: Rect): number | null {
  if (intersection(a, b)) {
    return null;
  }

  const facing = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) >= 0.4 * Math.min(a.h, b.h);
  return facing ? Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w)) : null;
}

function capPerKind(findings: Finding[]): Finding[] {
  const counts = new Map<string, number>();
  return [...findings]
    .sort((a, b) => compareSeverity(a.severity, b.severity))
    .filter((finding) => {
      const count = (counts.get(finding.kind) ?? 0) + 1;
      counts.set(finding.kind, count);
      return count <= MAX_FINDINGS_PER_KIND;
    });
}

export type AnalyzePass = 'top' | 'end';

export interface AnalyzeOptions {
  pass?: AnalyzePass;
}

export function analyzeSnapshot(snapshot: LayoutSnapshot, options: AnalyzeOptions = {}): Finding[] {
  const pass = options.pass ?? 'end';
  return capPerKind([
    ...overlapFindings(snapshot, pass),
    ...occlusionFindings(snapshot, pass),
    ...clippingFindings(snapshot),
    ...escapeFindings(snapshot),
    ...truncationFindings(snapshot),
    ...wordBreakFindings(snapshot),
    ...pageFindings(snapshot),
    ...targetFindings(snapshot),
  ]);
}
