import type { NutritionRules } from '@/utils/rules/nutrition';
import type { ReadingDecision } from '@/utils/scales/types';

export type ScaleRules = NutritionRules['scale'];

export interface IncomingReading {
  deviceId: string;
  measuredAt: number;
  weightKg: number;
  memoryKey: string | null;
  fromMemory: boolean;
}

export interface LedgerRow {
  id: string;
  deviceId: string;
  measuredAt: number;
  weightKg: number;
  memoryKey: string | null;
  deleted: boolean;
  deletedAt: number | null;
}

export type MetricMatchKind = 'weight' | 'bodyFat';

const MATCH_KIND_BY_METRIC_TYPE: Readonly<Record<string, MetricMatchKind>> = {
  weight: 'weight',
  body_fat: 'bodyFat',
};

export function matchKindOf(metricType: string): MetricMatchKind | null {
  return MATCH_KIND_BY_METRIC_TYPE[metricType] ?? null;
}

export interface MetricRow {
  id: string;
  measuredAt: number;
  value: number;
  deleted: boolean;
  deletedAt: number | null;
  scaleReadingId: string | null;
}

const MINUTE_MS = 60_000;

export function withinTolerance(delta: number, tolerance: number): boolean {
  return Math.round(Math.abs(delta) * 1000) <= Math.round(tolerance * 1000);
}

export function metricMatchTolerance(kind: MetricMatchKind, rules: ScaleRules): number {
  return kind === 'weight'
    ? rules.duplicate.metricDeltaKg
    : rules.duplicate.metricBodyFatDeltaPercent;
}

export function metricQueryRange(
  measuredAt: number,
  rules: ScaleRules
): { fromMs: number; toMs: number } {
  const windowMs = rules.duplicate.metricWindowMinutes * MINUTE_MS;

  return { fromMs: measuredAt - windowMs, toMs: measuredAt + windowMs };
}

function pickNearest<T extends { measuredAt: number; deleted: boolean }>(
  candidates: readonly T[],
  measuredAt: number
): T | null {
  let best: T | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;

  for (const candidate of candidates) {
    const distance = Math.abs(measuredAt - candidate.measuredAt);
    if (
      best === null ||
      distance < bestDistance ||
      (distance === bestDistance && !candidate.deleted && best.deleted)
    ) {
      best = candidate;
      bestDistance = distance;
    }
  }

  return best;
}

const SECOND_MS = 1000;

export function ledgerRowBlocks(
  row: LedgerRow,
  incoming: Pick<IncomingReading, 'measuredAt' | 'fromMemory'>,
  rules: ScaleRules
): boolean {
  if (row.deletedAt === null || incoming.fromMemory) {
    return true;
  }

  return incoming.measuredAt - row.deletedAt < rules.duplicate.undoRepeatSeconds * SECOND_MS;
}

export function metricRowBlocks(
  row: MetricRow,
  incoming: { measuredAt: number; fromMemory: boolean },
  rules: ScaleRules
): boolean {
  if (
    !row.deleted ||
    incoming.fromMemory ||
    row.scaleReadingId === null ||
    row.deletedAt === null
  ) {
    return true;
  }

  return incoming.measuredAt - row.deletedAt < rules.duplicate.undoRepeatSeconds * SECOND_MS;
}

export function findDuplicateReading(
  incoming: IncomingReading,
  existing: readonly LedgerRow[],
  rules: ScaleRules
): LedgerRow | null {
  if (incoming.fromMemory && incoming.memoryKey !== null) {
    const byMemory = existing.find((row) => row.memoryKey === incoming.memoryKey);
    if (byMemory) {
      return byMemory;
    }
  }

  const windowMs = rules.duplicate.sameScaleWindowMinutes * MINUTE_MS;
  const candidates = existing.filter(
    (row) =>
      row.deviceId === incoming.deviceId &&
      Math.abs(incoming.measuredAt - row.measuredAt) <= windowMs &&
      withinTolerance(incoming.weightKg - row.weightKg, rules.duplicate.sameScaleDeltaKg)
  );

  return pickNearest(candidates, incoming.measuredAt);
}

export function findMatchingMetric(
  incoming: { measuredAt: number; value: number },
  existing: readonly MetricRow[],
  kind: MetricMatchKind,
  rules: ScaleRules
): MetricRow | null {
  const windowMs = rules.duplicate.metricWindowMinutes * MINUTE_MS;
  const tolerance = metricMatchTolerance(kind, rules);
  const candidates = existing.filter(
    (row) =>
      Math.abs(incoming.measuredAt - row.measuredAt) <= windowMs &&
      withinTolerance(incoming.value - row.value, tolerance)
  );

  return pickNearest(candidates, incoming.measuredAt);
}

export function classifyDuplicate(
  readingMatch: LedgerRow | null,
  metricMatch: MetricRow | null
): ReadingDecision | null {
  if (readingMatch) {
    return { kind: 'duplicate', of: 'reading' };
  }

  if (metricMatch) {
    return { kind: 'duplicate', of: metricMatch.deleted ? 'deletedMetric' : 'metric' };
  }

  return null;
}
