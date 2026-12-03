import { Q } from '@nozbe/watermelondb';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { DEFAULT_BATCH_SIZE } from '@/constants/database';
import { database } from '@/database';
import NutritionGoal from '@/database/models/NutritionGoal';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import {
  NutritionTargetService,
  type ResolvedNutritionTargets,
} from '@/database/services/NutritionTargetService';
import { useKeyedState } from '@/hooks/useKeyedState';
import {
  localCalendarDayDate,
  localDayClosedRangeMaxMs,
  localDayKeyPlusCalendarDays,
  localDayStartMs,
} from '@/utils/calendarDate';
import { HISTORICAL_NUTRITION_LOOKBACK_DAYS } from '@/utils/historicalNutritionParams';

export interface UseCurrentNutritionGoalParams {
  mode?: 'current' | 'history';
  date?: Date;
  initialLimit?: number;
  batchSize?: number;
  enableReactivity?: boolean;
  visible?: boolean;
}

export type UseCurrentNutritionGoalResultCurrent = {
  goal: NutritionGoal | null;
  resolvedMacros: ResolvedNutritionTargets | null;
  isLoading: boolean;
};

export type UseCurrentNutritionGoalResultHistory = {
  goals: NutritionGoal[];
  current: NutritionGoal | null;
  resolvedMacros: ResolvedNutritionTargets | null;
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  loadMore: () => Promise<void>;
  refresh: () => Promise<void>;
};

export type UseCurrentNutritionGoalResult =
  UseCurrentNutritionGoalResultCurrent | UseCurrentNutritionGoalResultHistory;

export function useCurrentNutritionGoal(
  params?: UseCurrentNutritionGoalParams & { mode?: 'current' }
): UseCurrentNutritionGoalResultCurrent;

export function useCurrentNutritionGoal(
  params: UseCurrentNutritionGoalParams & { mode: 'history' }
): UseCurrentNutritionGoalResultHistory;

export function useCurrentNutritionGoal({
  mode = 'current',
  date,
  initialLimit = 5,
  batchSize = DEFAULT_BATCH_SIZE,
  enableReactivity = true,
  visible = true,
}: UseCurrentNutritionGoalParams = {}): UseCurrentNutritionGoalResult {
  const [goal, setGoal] = useState<NutritionGoal | null>(null);
  const [resolvedMacros, setResolvedNutritionTargets] =
    useKeyedState<ResolvedNutritionTargets | null>(
      (previous) =>
        previous === undefined || (mode === 'current' && !goal) ? null : previous.value,
      [goal, mode]
    );
  const [isLoadingCurrent, setIsLoadingCurrent] = useKeyedState<boolean>(
    (previous) => previous === undefined || mode === 'current' || previous.value,
    [date, mode, enableReactivity]
  );
  const [currentResolutionVersion, setCurrentResolutionVersion] = useState(0);
  const displayDateRef = useRef<Date>(localCalendarDayDate(date ?? new Date()));

  const [goals, setGoals] = useState<NutritionGoal[]>([]);
  const [currentGoal, setCurrentGoal] = useState<NutritionGoal | null>(null);
  const [currentGoalResolvedNutritionTargets, setCurrentGoalResolvedNutritionTargets] =
    useKeyedState<ResolvedNutritionTargets | null>(
      (previous) =>
        previous === undefined || (mode === 'history' && !currentGoal) ? null : previous.value,
      [currentGoal, mode]
    );
  const [historyResolutionVersion, setHistoryResolutionVersion] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [currentOffset, setCurrentOffset] = useState(0);

  const loadInitialGoals = useCallback(async () => {
    if (!visible) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setCurrentOffset(0);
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
      setCurrentOffset(initialLimit);

      const current = await NutritionGoalService.getCurrent();
      setCurrentGoal(current);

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
      const goalHistory = await NutritionGoalService.getGoalsHistory(batchSize, currentOffset);

      if (goalHistory.length === 0) {
        setHasMore(false);
        setIsLoadingMore(false);
        return;
      }

      setGoals((prev) => [...prev, ...goalHistory]);

      const newOffset = currentOffset + goalHistory.length;
      setCurrentOffset(newOffset);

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
  }, [isLoadingMore, hasMore, visible, currentOffset, batchSize]);

  useEffect(() => {
    if (mode !== 'current') {
      return;
    }

    displayDateRef.current = localCalendarDayDate(date ?? new Date());

    let cancelled = false;
    const fetchGoalForDate = () => {
      NutritionGoalService.getGoalForDate(displayDateRef.current)
        .then((g) => {
          if (!cancelled) {
            setGoal(g);
            setIsLoadingCurrent(false);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setGoal(null);
            setIsLoadingCurrent(false);
          }
        });
    };

    // eslint-disable-next-line react-you-might-not-need-an-effect/no-adjust-state-on-prop-change, react-you-might-not-need-an-effect/no-external-store-subscription -- the effect fetches the goal and subscribes to the nutrition_goals observable; that is async I/O, not a value derivable in render
    fetchGoalForDate();

    if (!enableReactivity) {
      return () => {
        cancelled = true;
      };
    }

    const goalQuery = database
      .get<NutritionGoal>('nutrition_goals')
      .query(Q.where('deleted_at', Q.eq(null)));

    const subscription = goalQuery
      .observeWithColumns(['target_mode', 'is_dynamic', 'effective_until', 'updated_at'])
      .subscribe({
        next: () => {
          fetchGoalForDate();
          setCurrentResolutionVersion((version) => version + 1);
        },
        error: () => {
          setGoal(null);
          setIsLoadingCurrent(false);
        },
      });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [date, mode, enableReactivity, setIsLoadingCurrent]);

  useEffect(() => {
    if (mode !== 'current' || !enableReactivity || !goal?.isDynamic) {
      return;
    }

    const asOfDayMs = displayDateRef.current.getTime();
    const asOfMetricMaxMs = localDayClosedRangeMaxMs(displayDateRef.current);
    const historyStartMs = localDayKeyPlusCalendarDays(
      asOfDayMs,
      -HISTORICAL_NUTRITION_LOOKBACK_DAYS
    );

    const latestHeightQuery = database
      .get('user_metrics')
      .query(
        Q.where('type', 'height'),
        Q.where('date', Q.lte(asOfMetricMaxMs)),
        Q.where('deleted_at', Q.eq(null)),
        Q.sortBy('date', Q.desc),
        Q.sortBy('updated_at', Q.desc),
        Q.take(1)
      );
    const latestWeightQuery = database
      .get('user_metrics')
      .query(
        Q.where('type', 'weight'),
        Q.where('date', Q.lte(asOfMetricMaxMs)),
        Q.where('deleted_at', Q.eq(null)),
        Q.sortBy('date', Q.desc),
        Q.sortBy('updated_at', Q.desc),
        Q.take(1)
      );
    const latestBodyFatQuery = database
      .get('user_metrics')
      .query(
        Q.where('type', 'body_fat'),
        Q.where('date', Q.lte(asOfMetricMaxMs)),
        Q.where('deleted_at', Q.eq(null)),
        Q.sortBy('date', Q.desc),
        Q.sortBy('updated_at', Q.desc),
        Q.take(1)
      );
    const historicalMetricQuery = database
      .get('user_metrics')
      .query(
        Q.where('type', Q.oneOf(['weight', 'body_fat'])),
        Q.where('date', Q.gte(historyStartMs)),
        Q.where('date', Q.lte(asOfMetricMaxMs)),
        Q.where('deleted_at', Q.eq(null))
      );
    const logQuery = database
      .get('nutrition_logs')
      .query(
        Q.where('date', Q.gte(historyStartMs)),
        Q.where('date', Q.lte(asOfDayMs)),
        Q.where('deleted_at', Q.eq(null))
      );

    const subscriptions = [
      latestHeightQuery.observe().subscribe({
        next: () => setCurrentResolutionVersion((version) => version + 1),
      }),
      latestWeightQuery.observe().subscribe({
        next: () => setCurrentResolutionVersion((version) => version + 1),
      }),
      latestBodyFatQuery.observe().subscribe({
        next: () => setCurrentResolutionVersion((version) => version + 1),
      }),
      historicalMetricQuery.observe().subscribe({
        next: () => setCurrentResolutionVersion((version) => version + 1),
      }),
      logQuery.observe().subscribe({
        next: () => setCurrentResolutionVersion((version) => version + 1),
      }),
    ];

    return () => subscriptions.forEach((subscription) => subscription.unsubscribe());
  }, [date, mode, enableReactivity, goal]);

  useEffect(() => {
    if (mode !== 'current' || !goal) {
      return;
    }

    let cancelled = false;
    NutritionTargetService.resolve(goal, displayDateRef.current)
      .then((nextResolvedNutritionTargets) => {
        if (!cancelled) {
          setResolvedNutritionTargets(nextResolvedNutritionTargets);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setResolvedNutritionTargets(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [goal, date, mode, currentResolutionVersion, setResolvedNutritionTargets]);

  useEffect(() => {
    if (!enableReactivity || !visible) {
      return;
    }

    const subscription = database
      .get('nutrition_target_periods')
      .query(Q.where('deleted_at', Q.eq(null)))
      .observeWithColumns([
        'effective_from',
        'effective_until',
        'total_calories',
        'protein',
        'carbs',
        'fats',
        'fiber',
      ])
      .subscribe({
        next: () => {
          setCurrentResolutionVersion((n) => n + 1);
          setHistoryResolutionVersion((n) => n + 1);
        },
      });
    return () => subscription.unsubscribe();
  }, [enableReactivity, visible]);

  useEffect(() => {
    if (mode !== 'history') {
      return;
    }

    if (!enableReactivity || !visible) {
      if (visible) {
        const run = () => {
          void loadInitialGoals();
        };

        run();
      }

      return;
    }

    const query = database
      .get<NutritionGoal>('nutrition_goals')
      .query(Q.where('deleted_at', Q.eq(null)), Q.sortBy('created_at', Q.desc), Q.take(1));

    const subscription = query.observe().subscribe({
      next: () => {
        // eslint-disable-next-line @typescript-eslint/no-floating-promises
        loadInitialGoals();
      },
      error: (err) => {
        console.error('Error observing nutrition goals:', err);
      },
    });

    const runInit = () => {
      void loadInitialGoals();
    };

    runInit();

    return () => subscription.unsubscribe();
  }, [mode, enableReactivity, visible, loadInitialGoals]);

  useEffect(() => {
    if (mode !== 'history' || !visible || !enableReactivity || !currentGoal?.isDynamic) {
      return;
    }

    const todayDayMs = localDayStartMs(new Date());
    const todayMetricMaxMs = localDayClosedRangeMaxMs(new Date());
    const historyStartMs = localDayKeyPlusCalendarDays(
      todayDayMs,
      -HISTORICAL_NUTRITION_LOOKBACK_DAYS
    );
    const latestHeightQuery = database
      .get('user_metrics')
      .query(
        Q.where('type', 'height'),
        Q.where('date', Q.lte(todayMetricMaxMs)),
        Q.where('deleted_at', Q.eq(null)),
        Q.sortBy('date', Q.desc),
        Q.sortBy('updated_at', Q.desc),
        Q.take(1)
      );
    const latestWeightQuery = database
      .get('user_metrics')
      .query(
        Q.where('type', 'weight'),
        Q.where('date', Q.lte(todayMetricMaxMs)),
        Q.where('deleted_at', Q.eq(null)),
        Q.sortBy('date', Q.desc),
        Q.sortBy('updated_at', Q.desc),
        Q.take(1)
      );
    const latestBodyFatQuery = database
      .get('user_metrics')
      .query(
        Q.where('type', 'body_fat'),
        Q.where('date', Q.lte(todayMetricMaxMs)),
        Q.where('deleted_at', Q.eq(null)),
        Q.sortBy('date', Q.desc),
        Q.sortBy('updated_at', Q.desc),
        Q.take(1)
      );
    const historicalMetricQuery = database
      .get('user_metrics')
      .query(
        Q.where('type', Q.oneOf(['weight', 'body_fat'])),
        Q.where('date', Q.gte(historyStartMs)),
        Q.where('date', Q.lte(todayMetricMaxMs)),
        Q.where('deleted_at', Q.eq(null))
      );
    const logQuery = database
      .get('nutrition_logs')
      .query(
        Q.where('date', Q.gte(historyStartMs)),
        Q.where('date', Q.lte(todayDayMs)),
        Q.where('deleted_at', Q.eq(null))
      );

    const subscriptions = [
      latestHeightQuery.observe().subscribe({
        next: () => setHistoryResolutionVersion((version) => version + 1),
      }),
      latestWeightQuery.observe().subscribe({
        next: () => setHistoryResolutionVersion((version) => version + 1),
      }),
      latestBodyFatQuery.observe().subscribe({
        next: () => setHistoryResolutionVersion((version) => version + 1),
      }),
      historicalMetricQuery.observe().subscribe({
        next: () => setHistoryResolutionVersion((version) => version + 1),
      }),
      logQuery.observe().subscribe({
        next: () => setHistoryResolutionVersion((version) => version + 1),
      }),
    ];

    return () => subscriptions.forEach((subscription) => subscription.unsubscribe());
  }, [mode, visible, enableReactivity, currentGoal]);

  useEffect(() => {
    if (mode !== 'history' || !currentGoal) {
      return;
    }

    let cancelled = false;
    NutritionTargetService.resolve(currentGoal, new Date())
      .then((nextResolvedNutritionTargets) => {
        if (!cancelled) {
          setCurrentGoalResolvedNutritionTargets(nextResolvedNutritionTargets);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCurrentGoalResolvedNutritionTargets(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [currentGoal, mode, historyResolutionVersion, setCurrentGoalResolvedNutritionTargets]);

  const currentResult = useMemo(
    () => ({
      goal,
      resolvedMacros,
      isLoading: isLoadingCurrent,
    }),
    [goal, resolvedMacros, isLoadingCurrent]
  );

  const historyResult = useMemo(
    () => ({
      goals,
      current: currentGoal,
      resolvedMacros: currentGoalResolvedNutritionTargets,
      isLoading,
      isLoadingMore,
      hasMore,
      loadMore,
      refresh: loadInitialGoals,
    }),
    [
      goals,
      currentGoal,
      currentGoalResolvedNutritionTargets,
      isLoading,
      isLoadingMore,
      hasMore,
      loadMore,
      loadInitialGoals,
    ]
  );

  return (mode === 'history' ? historyResult : currentResult) as UseCurrentNutritionGoalResult;
}
