import { useMemo } from 'react';

import type NutritionGoal from '@/database/models/NutritionGoal';
import {
  NutritionTargetService,
  type ResolvedNutritionTargets,
} from '@/database/services/NutritionTargetService';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';

type ResolveRequest = { goal: NutritionGoal; asOfDayMs: number | null; version: number };

export function useResolvedNutritionTargets(
  goal: NutritionGoal | null,
  asOfDayMs: number | null,
  version: number
): ResolvedNutritionTargets | null {
  const request = useMemo<ResolveRequest | null>(
    () => (goal ? { goal, asOfDayMs, version } : null),
    [goal, asOfDayMs, version]
  );

  const { value, previous, isLoading } = useKeyedAsync<
    ResolveRequest,
    ResolvedNutritionTargets | null
  >(
    request,
    ({ goal: requestedGoal, asOfDayMs: dayMs }) =>
      NutritionTargetService.resolve(requestedGoal, dayMs === null ? new Date() : new Date(dayMs)),
    null,
    { scope: 'useResolvedNutritionTargets' }
  );

  if (!goal) {
    return null;
  }

  return isLoading ? previous : value;
}
