import { type Model, Q } from '@nozbe/watermelondb';

import { fetchByIds } from '@/database/queryByIds';

export async function findLiveIds(table: string, ids: readonly string[]): Promise<Set<string>> {
  if (ids.length === 0) {
    return new Set();
  }

  const records = await fetchByIds<Model>(table, 'id', [...ids], Q.where('deleted_at', Q.eq(null)));

  return new Set(records.map((record) => record.id));
}
