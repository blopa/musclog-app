import { type Database, type Model, Q } from '@nozbe/watermelondb';

/**
 * Every id in a `Q.oneOf(...)` is a bound parameter, and SQLite caps those per statement
 * (`SQLITE_MAX_VARIABLE_NUMBER`, historically 999).
 */
export const MAX_QUERY_IDS = 300;

export const MAX_BATCH_OPERATIONS = 500;

export function chunked<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }

  return chunks;
}

function idChunkQueries<T extends Model>(
  database: Database,
  table: string,
  column: string,
  ids: readonly string[],
  extraClauses: Q.Clause[]
) {
  return chunked([...new Set(ids)], MAX_QUERY_IDS).map((chunk) =>
    database.get<T>(table).query(Q.where(column, Q.oneOf(chunk)), ...extraClauses)
  );
}

export async function fetchByIdsFrom<T extends Model>(
  database: Database,
  table: string,
  column: string,
  ids: readonly string[],
  ...extraClauses: Q.Clause[]
): Promise<T[]> {
  const rows: T[] = [];
  for (const query of idChunkQueries<T>(database, table, column, ids, extraClauses)) {
    rows.push(...(await query.fetch()));
  }

  return rows;
}

export async function fetchMapByIdsFrom<T extends Model>(
  database: Database,
  table: string,
  column: string,
  ids: readonly string[],
  ...extraClauses: Q.Clause[]
): Promise<Map<string, T>> {
  const rows = await fetchByIdsFrom<T>(database, table, column, ids, ...extraClauses);

  return new Map(rows.map((row) => [row.id, row]));
}

export async function fetchRawByIdsFrom<Row>(
  database: Database,
  table: string,
  column: string,
  ids: readonly string[],
  ...extraClauses: Q.Clause[]
): Promise<Row[]> {
  const rows: Row[] = [];
  for (const query of idChunkQueries(database, table, column, ids, extraClauses)) {
    rows.push(...((await query.unsafeFetchRaw()) as Row[]));
  }

  return rows;
}
