import type { SyncRow, SyncValue } from './documentRows';
import type { IdMaps } from './jsonIds';
import { withoutPictures, withOwnPictures } from './pictures';
import type { SyncedTable } from './syncedTables';

export interface Column {
  name: string;
  type: 'string' | 'number' | 'boolean';
}

type StoredRow = Record<string, unknown>;

const isSharedImage = (value: unknown): boolean => String(value).startsWith('https://');

function wireValue({ name, type }: Column, value: unknown): SyncValue {
  if (value == null || (name === 'image_url' && !isSharedImage(value))) {
    return null;
  }

  if (type === 'boolean') {
    return Boolean(value);
  }

  if (type === 'number') {
    return Number.isFinite(Number(value)) ? Number(value) : null;
  }

  return typeof value === 'number' ? value : String(value);
}

export const referencedIds = (
  { references = {} }: SyncedTable,
  row: StoredRow,
  maps: IdMaps
): StoredRow =>
  Object.fromEntries(
    Object.entries(references).map(([column, table]) => {
      const id = row[column];
      return [column, id == null ? null : (maps[table]?.get(String(id)) ?? id)];
    })
  );

export const sentColumns = (
  columns: readonly Column[],
  { phoneOnly = [] }: SyncedTable
): Column[] => columns.filter(({ name }) => !phoneOnly.includes(name));

export function toWireRow(spec: SyncedTable, columns: readonly Column[], row: StoredRow): SyncRow {
  const { mayHoldPictures = [] } = spec;
  const values = sentColumns(columns, spec)
    .map((column) => {
      const value = row[column.name];
      return [
        column.name,
        wireValue(column, mayHoldPictures.includes(column.name) ? withoutPictures(value) : value),
      ] as const;
    })
    .filter(([, value]) => value !== null);

  return {
    ...Object.fromEntries(values),
    id: String(row.id),
    updated_at: Math.round(Number(row.updated_at)),
  };
}

export function keepOnThisPhone(
  columns: readonly Column[],
  { phoneOnly = [], mayHoldPictures = [] }: SyncedTable,
  pulled: StoredRow,
  local: StoredRow
): StoredRow {
  const kept = columns.flatMap(({ name }): [string, unknown][] => {
    if (phoneOnly.includes(name)) {
      return [[name, local[name] ?? null]];
    }

    if (mayHoldPictures.includes(name)) {
      return [[name, withOwnPictures(pulled[name], local[name])]];
    }

    return name === 'image_url' &&
      pulled[name] == null &&
      local[name] != null &&
      !isSharedImage(local[name])
      ? [[name, local[name]]]
      : [];
  });

  return { ...pulled, ...Object.fromEntries(kept) };
}
