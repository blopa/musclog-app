export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Viewport {
  width: number;
  height: number;
}

export type NodeKind = 'text' | 'interactive' | 'input' | 'image';

export interface LayoutNode {
  id: number;
  parent: number | null;
  kind: NodeKind;
  label: string;
  path: string;
  scrollContext: string;
  rects: Rect[];
  visible: Rect[];
  lossRatio: number;
  spillsX: boolean;
  spillsY: boolean;
  truncated: boolean;
  brokenWords: string[];
  coveredBy: string | null;
  coveredByFixed: boolean;
  coveredShare: number;
  reachable: boolean;
  escapes?: { by: number; surface: string } | null;
}

export interface LayoutSnapshot {
  viewport: Viewport;
  documentWidth: number;
  nodes: LayoutNode[];
  capped: boolean;
}

export type FindingKind =
  | 'overlap'
  | 'occluded'
  | 'clipped'
  | 'truncated'
  | 'word-break'
  | 'overflow-x'
  | 'unreachable'
  | 'small-target'
  | 'tight-gap'
  | 'escaped';

export type Severity = 'error' | 'warn' | 'info';

export interface Finding {
  chrome?: boolean;
  kind: FindingKind;
  severity: Severity;
  message: string;
  labels: string[];
  paths: string[];
  rects: Rect[];
}
