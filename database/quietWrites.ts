import { type Model, Q } from '@nozbe/watermelondb';
import { sanitizedRaw } from '@nozbe/watermelondb/RawRecord';

import { chunked, MAX_BATCH_OPERATIONS } from '@/database/chunkedQuery';

import { database } from './database-instance';
import type { TableRow } from './portableRows';
import { schema } from './schema';

type SqlValue = string | number | null;
type SqlStatement = [string, SqlValue[]];

interface LokiCollection {
  clear: () => void;
  by: (field: 'id', id: string) => TableRow | undefined;
  find: (query: object) => TableRow[];
  insert: (row: TableRow) => void;
  remove: (row: TableRow) => void;
  update: (row: TableRow) => void;
}
interface Loki {
  getCollection: (table: string) => LokiCollection;
}

const usesLoki = (): boolean =>
  (database.adapter.underlyingAdapter.constructor as { adapterType?: string }).adapterType ===
  'loki';

async function executeSql(statements: SqlStatement[]): Promise<void> {
  for (const sqls of chunked(statements, MAX_BATCH_OPERATIONS)) {
    await database.adapter.unsafeExecute({ sqls });
  }
}

const executeLoki = (write: (loki: Loki) => void): Promise<void> =>
  database.adapter.unsafeExecute({ loki: (loki) => write(loki as unknown as Loki) });

export interface RowVersion {
  id: string;
  updated_at: number;
}

const SET_ASIDE = 'setAside';

export const isSetAside = Q.where('_changed', SET_ASIDE);

export const markSyncedSql = (
  table: string,
  { id, updated_at }: RowVersion,
  changed = ''
): SqlStatement => [
  `UPDATE "${table}" SET "_status" = 'synced', "_changed" = ? WHERE "id" = ? AND IFNULL("updated_at", 0) = ? AND "_status" != 'deleted'`,
  [changed, id, updated_at],
];

export const markSynced = (table: string, versions: readonly RowVersion[]): Promise<void> =>
  markHandled(table, versions, '');

export const setAside = (table: string, versions: readonly RowVersion[]): Promise<void> =>
  markHandled(table, versions, SET_ASIDE);

async function markHandled(
  table: string,
  versions: readonly RowVersion[],
  changed: string
): Promise<void> {
  if (!usesLoki()) {
    return executeSql(versions.map((version) => markSyncedSql(table, version, changed)));
  }

  return executeLoki((loki) => {
    const collection = loki.getCollection(table);

    for (const { id, updated_at } of versions) {
      const row = collection.by('id', id);

      if (row && (row.updated_at ?? 0) === updated_at && row._status !== 'deleted') {
        collection.update(Object.assign(row, { _status: 'synced', _changed: changed }));
      }
    }
  });
}

export const markUnsyncedSql = (table: string, ids?: readonly string[]): SqlStatement[] => {
  const statement = `UPDATE "${table}" SET "_status" = 'created', "_changed" = '' WHERE "_status" = 'synced'`;
  return ids ? ids.map((id) => [`${statement} AND "id" = ?`, [id]]) : [[statement, []]];
};

export async function markUnsynced(table: string, ids?: readonly string[]): Promise<void> {
  if (!usesLoki()) {
    return executeSql(markUnsyncedSql(table, ids));
  }

  return executeLoki((loki) => {
    const collection = loki.getCollection(table);
    const wanted = ids && new Set(ids);

    for (const row of collection.find({ _status: 'synced' })) {
      if (!wanted || wanted.has(String(row.id))) {
        collection.update(Object.assign(row, { _status: 'created', _changed: '' }));
      }
    }
  });
}

export const putRowSql = (table: string, row: Record<string, SqlValue>): SqlStatement => {
  const columns = Object.keys(row);
  return [
    `INSERT OR REPLACE INTO "${table}" (${columns.map((name) => `"${name}"`).join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    Object.values(row),
  ];
};

export async function putRows(
  table: string,
  rows: readonly Record<string, SqlValue>[]
): Promise<void> {
  if (!usesLoki()) {
    return executeSql(rows.map((row) => putRowSql(table, row)));
  }

  return executeLoki((loki) => {
    const collection = loki.getCollection(table);

    for (const row of rows) {
      const stored = collection.by('id', String(row.id));

      if (stored) {
        collection.update(Object.assign(stored, row));
      } else {
        collection.insert({ ...row });
      }
    }
  });
}

export async function removeRows(table: string, ids: readonly string[]): Promise<void> {
  if (!usesLoki()) {
    return executeSql(ids.map((id) => [`DELETE FROM "${table}" WHERE "id" = ?`, [id]]));
  }

  return executeLoki((loki) => {
    const collection = loki.getCollection(table);

    for (const id of ids) {
      const row = collection.by('id', id);

      if (row) {
        collection.remove(row);
      }
    }
  });
}

export const removeAllRows = (table: string): Promise<void> =>
  usesLoki()
    ? executeLoki((loki) => loki.getCollection(table).clear())
    : executeSql([[`DELETE FROM "${table}"`, []]]);

export function prepareQuietWrite(
  table: string,
  record: Model | undefined,
  raw: TableRow,
  { isDestroyed }: { isDestroyed: boolean }
): Model {
  if (!record) {
    return database.get(table).prepareCreateFromDirtyRaw(raw);
  }

  if (isDestroyed) {
    return record.prepareDestroyPermanently();
  }

  return record.prepareUpdate(() => {
    record._raw = sanitizedRaw(raw, schema.tables[table]);
  });
}

export async function readRows(table: string, ...clauses: Q.Clause[]): Promise<TableRow[]> {
  const rows = await database
    .get(table)
    .query(...clauses)
    .unsafeFetchRaw();
  return rows.map((row: TableRow) => ({ ...row }));
}
