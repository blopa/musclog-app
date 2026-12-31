import { useMemo } from 'react';

import { type CopyPortionRow, copyPortionRows } from '@/components/nutrition/copyPortions';
import type { ResolvedLogEntry } from '@/components/nutrition/foodTypes';
import { MealService } from '@/database/services/MealService';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';

/** `null` until the saved meals are known, so one never shows as loose foods. */
export function useCopyPortionRows(
  entries: readonly ResolvedLogEntry[] | null
): CopyPortionRow[] | null {
  const groupIds = entries
    ? [...new Set(entries.flatMap(({ log }) => (log.groupId ? [log.groupId] : [])))].sort().join()
    : null;
  const { value: savedMealIds, isLoading } = useKeyedAsync<string, ReadonlySet<string> | null>(
    groupIds,
    (ids) => MealService.getLiveMealIds(ids ? ids.split(',') : []),
    null,
    { scope: 'useCopyPortionRows' }
  );

  return useMemo(
    () => (entries && savedMealIds && !isLoading ? copyPortionRows(entries, savedMealIds) : null),
    [entries, savedMealIds, isLoading]
  );
}
