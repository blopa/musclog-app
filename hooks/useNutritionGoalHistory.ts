import { Q } from '@nozbe/watermelondb';
import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';

import { DEFAULT_BATCH_SIZE } from '@/constants/database';
import { database } from '@/database';
import NutritionGoal from '@/database/models/NutritionGoal';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import type { ResolvedNutritionTargets } from '@/database/services/NutritionTargetService';
import {
  subscribeToDynamicTargetInputs,
  subscribeToTargetPeriods,
} from '@/hooks/nutritionGoalObservers';
import { useResolvedNutritionTargets } from '@/hooks/useResolvedNutritionTargets';
import { localCalendarDayDate } from '@/utils/calendarDate';

export interface UseNutritionGoalHistoryParams {
  initialLimit?: number;
  batchSize?: number;
  enableReactivity?: boolean;
  visible?: boolean;
}

export type UseNutritionGoalHistoryResult = {
  goals: NutritionGoal[];
  current: NutritionGoal | null;
  resolvedMacros: ResolvedNutritionTargets | null;
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  loadMore: () => Promise<void>;
  refresh: () => Promise<void>;
};

export function useNutritionGoalHistory({
  initialLimit = 5,
  batchSize = DEFAULT_BATCH_SIZE,
  enableReactivity = true,
  visible = true,
}: UseNutritionGoalHistoryParams = {}): UseNutritionGoalHistoryResult {
  const [goals, setGoals] = useState<NutritionGoal[]>([]);
  const [current, setCurrent] = useState<NutritionGoal | null>(null);
  const [version, bumpVersion] = useReducer((count: number) => count + 1, 0);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [offset, setOffset] = useState(0);

  const refresh = useCallback(async () => {
    if (!visible) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setOffset(0);
    setHasMore(true);

    try {
      const goalHistory = await NutritionGoalService.getGoalsHistory(initialLimit);

      if (goalHistory.length === 0) {
        setGoals([]);
        setHasMore(false);
        setIsLoading(false);
        return;
      }

      setGoals(goalHistory);
      setOffset(initialLimit);
      setCurrent(await NutritionGoalService.getCurrent());

      if (goalHistory.length < initialLimit) {
        setHasMore(false);
      } else {
        const nextBatch = await NutritionGoalService.getGoalsHistory(1, initialLimit);
        setHasMore(nextBatch.length > 0);
      }
    } catch (err) {
      console.error('Error loading nutrition goals history:', err);
      setGoals([]);
      setHasMore(false);
    } finally {
      setIsLoading(false);
    }
  }, [visible, initialLimit]);

  const loadMore = useCallback(async () => {
    if (isLoadingMore || !hasMore || !visible) {
      return;
    }

    setIsLoadingMore(true);

    try {
      const goalHistory = await NutritionGoalService.getGoalsHistory(batchSize, offset);

      if (goalHistory.length === 0) {
        setHasMore(false);
        setIsLoadingMore(false);
        return;
      }

      setGoals((previous) => [...previous, ...goalHistory]);

      const newOffset = offset + goalHistory.length;
      setOffset(newOffset);

      if (goalHistory.length < batchSize) {
        setHasMore(false);
      } else {
        const nextBatch = await NutritionGoalService.getGoalsHistory(1, newOffset);
        setHasMore(nextBatch.length > 0);
      }
    } catch (err) {
      console.error('Error loading more nutrition goals:', err);
      setHasMore(false);
    } finally {
      setIsLoadingMore(false);
    }
  }, [isLoadingMore, hasMore, visible, offset, batchSize]);

  useEffect(() => {
    if (!visible) {
      return;
    }

    if (!enableReactivity) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- loads the first page of goals from the database, async I/O that cannot be derived in render
      void refresh();
      return;
    }

    const subscription = database
      .get<NutritionGoal>('nutrition_goals')
      .query(Q.where('deleted_at', Q.eq(null)), Q.sortBy('created_at', Q.desc), Q.take(1))
      .observe()
      .subscribe({
        next: () => {
          void refresh();
        },
        error: (err) => {
          console.error('Error observing nutrition goals:', err);
        },
      });

    return () => subscription.unsubscribe();
  }, [enableReactivity, visible, refresh]);

  const isDynamic = current?.isDynamic ?? false;

  useEffect(() => {
    if (!enableReactivity || !visible) {
      return;
    }

    const unsubscribers = [
      subscribeToTargetPeriods(bumpVersion),
      ...(isDynamic
        ? [subscribeToDynamicTargetInputs(localCalendarDayDate(new Date()), bumpVersion)]
        : []),
    ];

    return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
  }, [enableReactivity, visible, isDynamic]);

  const resolvedMacros = useResolvedNutritionTargets(current, null, version);

  return useMemo(
    () => ({
      goals,
      current,
      resolvedMacros,
      isLoading,
      isLoadingMore,
      hasMore,
      loadMore,
      refresh,
    }),
    [goals, current, resolvedMacros, isLoading, isLoadingMore, hasMore, loadMore, refresh]
  );
}
