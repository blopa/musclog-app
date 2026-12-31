/* eslint-disable no-relative-import-paths/no-relative-import-paths -- the Cloud Worker bundles a copy of this file and cannot resolve the `@/` alias. */
import databaseColumns from '../../data/databaseColumns.json';

export interface Column {
  name: string;
  type: 'string' | 'number' | 'boolean';
  isOptional: boolean;
}

const TABLES: ReadonlyMap<string, readonly Column[]> = new Map(
  Object.entries(databaseColumns).map(([table, columns]) => [
    table,
    Object.entries(columns).map(([name, type]) => ({
      name,
      type: type.replace('?', '') as Column['type'],
      isOptional: type.endsWith('?'),
    })),
  ])
);

export const TABLE_NAMES: readonly string[] = [...TABLES.keys()];

export const isTable = (table: string): boolean => TABLES.has(table);

export const columnsOf = (table: string): readonly Column[] => TABLES.get(table) ?? [];
