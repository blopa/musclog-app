import { DatabaseSync } from 'node:sqlite';

import type { SQLiteDatabase } from 'expo-sqlite';

import {
  legacyCreateTableSql,
  legacyInsertSql,
  type LegacyV1Dump,
  planLegacyV1Tables,
} from '@/utils/legacyV1Backup';

export function loadLegacyDump(dump: LegacyV1Dump): SQLiteDatabase {
  const sqlite = new DatabaseSync(':memory:');
  for (const plan of planLegacyV1Tables(dump)) {
    sqlite.exec(legacyCreateTableSql(plan));
    const insert = sqlite.prepare(legacyInsertSql(plan));
    for (const row of plan.rows) {
      insert.run(...row);
    }
  }

  return {
    getAllAsync: async (sql: string, params: (string | number | null)[] = []) =>
      sqlite.prepare(sql).all(...params),
  } as unknown as SQLiteDatabase;
}
