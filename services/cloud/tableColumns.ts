import { schema } from '@/database/schema';
import { hashOf } from '@/utils/cloud/documentKeys';
import { SYNCED_SETTINGS } from '@/utils/cloud/syncedSettings';
import { SYNCED_TABLES, type SyncedTableName } from '@/utils/cloud/syncedTables';
import { type Column, sentColumns } from '@/utils/cloud/wireRow';

export const columnsOf = (table: SyncedTableName): Column[] =>
  schema.tables[table].columnArray as Column[];

export function whatThisAppSyncs(): string {
  const columns = [...SYNCED_TABLES].flatMap(([table, spec]) =>
    sentColumns(columnsOf(table), spec).map(({ name }) => `${table}.${name}`)
  );

  return String(hashOf([...columns, ...SYNCED_SETTINGS].sort().join()));
}
