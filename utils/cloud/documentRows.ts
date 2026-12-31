export type SyncValue = string | number | boolean | null;

export const GONE_REASONS = ['deleted', 'destroyed', 'moved'] as const;
export type GoneReason = (typeof GONE_REASONS)[number];

export interface SyncRow {
  id: string;
  updated_at: number;
  gone?: GoneReason;
  [column: string]: SyncValue | undefined;
}

export const EATEN_GRAMS = 'eaten_grams';

export type DocumentRows = Record<string, SyncRow[]>;
export type KnownColumns = Record<string, readonly string[]>;

const ROW_ID = /^[\x21-\x7e]{1,160}$/;
export const isRowId = (id: string): boolean => ROW_ID.test(id);

export interface MergeOutcome {
  rows: DocumentRows;
  changed: boolean;
  superseded: boolean;
}

export const CLOCK_SLACK_MS = 5 * 60 * 1000;

const isEmpty = (value: SyncValue | undefined): value is null | undefined =>
  value === null || value === undefined;

export function sameRow(a: SyncRow, b: SyncRow): boolean {
  const columns = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...columns].every(
    (column) => a[column] === b[column] || (isEmpty(a[column]) && isEmpty(b[column]))
  );
}

function wins(incoming: SyncRow, current: SyncRow): boolean {
  if (incoming.updated_at !== current.updated_at) {
    return incoming.updated_at > current.updated_at;
  }

  return incoming.gone !== undefined && current.gone === undefined;
}

function keepUnknownColumns(
  row: SyncRow,
  current: SyncRow | undefined,
  known: readonly string[] | undefined
): SyncRow {
  if (!current || row.gone || current.gone || !known) {
    return row;
  }

  const unknown = Object.entries(current).filter(
    ([column, value]) => !(column in row) && !known.includes(column) && !isEmpty(value)
  );

  return unknown.length > 0 ? { ...Object.fromEntries(unknown), ...row } : row;
}

export function mergeRows(
  stored: DocumentRows,
  incoming: DocumentRows,
  { known = {}, now }: { known?: KnownColumns; now: number }
): MergeOutcome {
  const rows: DocumentRows = { ...stored };
  let changed = false;
  let superseded = false;

  for (const [table, incomingRows] of Object.entries(incoming)) {
    const byId = new Map((stored[table] ?? []).map((row) => [row.id, row]));
    let tableChanged = false;

    for (const sent of incomingRows) {
      const isFromTheFuture = sent.updated_at > now + CLOCK_SLACK_MS;
      const row = isFromTheFuture ? { ...sent, updated_at: now } : sent;
      const current = byId.get(row.id);

      if (current && !wins(row, current)) {
        superseded ||= isFromTheFuture || !sameRow(row, current);
        continue;
      }

      const next = keepUnknownColumns(row, current, known[table]);
      superseded ||= isFromTheFuture || next !== row;
      byId.set(row.id, next);
      tableChanged = true;
    }

    if (tableChanged) {
      rows[table] = [...byId.values()];
      changed = true;
    }
  }

  return { rows, changed, superseded };
}
