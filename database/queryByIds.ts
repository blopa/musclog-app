import { type Model, Q } from '@nozbe/watermelondb';

/**
 * Maximum number of ids to put in a single `Q.oneOf(...)`.
 *
 * Every id becomes a bound parameter, and SQLite caps those per statement
 * (`SQLITE_MAX_VARIABLE_NUMBER`, historically 999). An unbounded `Q.oneOf` over a
 * caller-sized collection therefore throws once the collection grows — which is exactly
 * the case where batching mattered in the first place. Always go through
 * {@link fetchByIds} / {@link fetchMapByIds} rather than passing an array straight to
 * `Q.oneOf`.
 */
export const MAX_QUERY_IDS = 300;

export const MAX_BATCH_OPERATIONS = 500;

function appDatabase() {
  const { database } =
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('@/database/database-instance') as typeof import('@/database/database-instance');

  return database;
}

export function chunked<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }

  return chunks;
}

export async function fetchByIds<T extends Model>(
  table: string,
  column: string,
  ids: readonly string[],
  ...extraClauses: Q.Clause[]
): Promise<T[]> {
  const uniqueIds = [...new Set(ids)];
  if (uniqueIds.length === 0) {
    return [];
  }

  const rows: T[] = [];
  for (const chunk of chunked(uniqueIds, MAX_QUERY_IDS)) {
    rows.push(
      ...(await appDatabase()
        .get<T>(table)
        .query(Q.where(column, Q.oneOf(chunk)), ...extraClauses)
        .fetch())
    );
  }

  return rows;
}

export async function fetchRawByIds<Row>(
  table: string,
  column: string,
  ids: readonly string[],
  ...extraClauses: Q.Clause[]
): Promise<Row[]> {
  const uniqueIds = [...new Set(ids)];
  const rows: Row[] = [];
  for (const chunk of chunked(uniqueIds, MAX_QUERY_IDS)) {
    rows.push(
      ...(await appDatabase()
        .get(table)
        .query(Q.where(column, Q.oneOf(chunk)), ...extraClauses)
        .unsafeFetchRaw())
    );
  }

  return rows;
}

export async function fetchMapByIds<T extends Model>(
  table: string,
  column: string,
  ids: readonly string[],
  ...extraClauses: Q.Clause[]
): Promise<Map<string, T>> {
  const rows = await fetchByIds<T>(table, column, ids, ...extraClauses);

  return new Map(rows.map((row) => [row.id, row]));
}
