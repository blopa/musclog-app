import { isNestedTooDeep, parseBoundedJson } from './boundedJson';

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

export const MAX_COLUMNS = 80;
export const MAX_TEXT_LENGTH = 100_000;

export const isReservedName = (name: string): boolean => name in Object.prototype;

const DATE_COLUMN = /(^date|_at|_date|_until|_start|_end|_birth)$/;
const FIRST_DATE_MS = Date.UTC(1900, 0);
const END_OF_DATES_MS = Date.UTC(10_000, 0);

const isSensibleNumber = (column: string, value: number): boolean =>
  DATE_COLUMN.test(column)
    ? value >= FIRST_DATE_MS && value < END_OF_DATES_MS
    : value >= 0 && value <= Number.MAX_SAFE_INTEGER;

function hasNegativeNutrient(json: string): boolean {
  const nutrients = parseBoundedJson(json);

  return (
    typeof nutrients === 'object' &&
    nutrients !== null &&
    Object.values(nutrients).some((amount) => typeof amount === 'number' && amount < 0)
  );
}

function isSendableValue(column: string, value: unknown): boolean {
  if (typeof value === 'string') {
    const isJson = value.startsWith('{') || value.startsWith('[');
    return (
      value.length <= MAX_TEXT_LENGTH &&
      !(isJson && isNestedTooDeep(value)) &&
      !(column.endsWith('micros_json') && hasNegativeNutrient(value))
    );
  }

  if (typeof value === 'number') {
    return isSensibleNumber(column, value);
  }

  return value === null || typeof value === 'boolean';
}

export function isSendableRow(row: object): boolean {
  const entries = Object.entries(row);

  return (
    entries.length <= MAX_COLUMNS &&
    entries.every(([column, value]) => !isReservedName(column) && isSendableValue(column, value))
  );
}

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
