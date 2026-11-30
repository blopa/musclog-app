export const SET_TABLE_COLUMNS = { set: 32, weight: 66, reps: 50, check: 48 } as const;

export const COMPACT_SET_TABLE_WIDTH = 400;

export type SetTableColumn = 'set' | 'previous' | 'spacer' | 'weight' | 'reps' | 'check';

export function isCompactSetTable(width: number, fontScale: number): boolean {
  return width / fontScale < COMPACT_SET_TABLE_WIDTH;
}

export function entryLineColumns(compact: boolean): SetTableColumn[] {
  return compact
    ? ['set', 'spacer', 'weight', 'reps', 'check']
    : ['set', 'previous', 'weight', 'reps', 'check'];
}
