import { Q } from '@nozbe/watermelondb';

import type NutritionLog from '@/database/models/NutritionLog';
import { fetchByIds } from '@/database/queryByIds';
import { isMealPrepGroupId } from '@/utils/mealPrepGroupId';

type GroupMember = Pick<NutritionLog, 'id' | 'groupId'>;

export function assertOrdinaryDiaryRows(logs: readonly GroupMember[]): void {
  if (logs.some((log) => isMealPrepGroupId(log.groupId))) {
    throw new Error('Adjust a batch-linked portion in Meal Prep');
  }
}

/** Call inside the same writer as the mutation, before preparing any rows. */
export async function assertWholeMealPrepDiaryGroups(logs: readonly GroupMember[]): Promise<void> {
  const groupIds = logs.flatMap(({ groupId }) =>
    groupId && isMealPrepGroupId(groupId) ? [groupId] : []
  );
  if (groupIds.length === 0) {
    return;
  }

  const selectedIds = new Set(logs.map((log) => log.id));
  const liveRows = await fetchByIds<NutritionLog>(
    'nutrition_logs',
    'group_id',
    groupIds,
    Q.where('deleted_at', Q.eq(null))
  );
  if (liveRows.some(({ id }) => !selectedIds.has(id))) {
    throw new Error('Move or remove the whole batch-linked portion');
  }
}
