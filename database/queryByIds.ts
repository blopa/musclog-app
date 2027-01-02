import type { Model, Q } from '@nozbe/watermelondb';

import { fetchByIdsFrom, fetchMapByIdsFrom, fetchRawByIdsFrom } from '@/database/chunkedQuery';
import { database } from '@/database/database-instance';

export function fetchByIds<T extends Model>(
  table: string,
  column: string,
  ids: readonly string[],
  ...extraClauses: Q.Clause[]
): Promise<T[]> {
  return fetchByIdsFrom<T>(database, table, column, ids, ...extraClauses);
}

export function fetchRawByIds<Row>(
  table: string,
  column: string,
  ids: readonly string[],
  ...extraClauses: Q.Clause[]
): Promise<Row[]> {
  return fetchRawByIdsFrom<Row>(database, table, column, ids, ...extraClauses);
}

export function fetchMapByIds<T extends Model>(
  table: string,
  column: string,
  ids: readonly string[],
  ...extraClauses: Q.Clause[]
): Promise<Map<string, T>> {
  return fetchMapByIdsFrom<T>(database, table, column, ids, ...extraClauses);
}
