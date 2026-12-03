import { Q } from '@nozbe/watermelondb';
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';

import { DEFAULT_BATCH_SIZE } from '@/constants/database';
import { database } from '@/database';
import { dayRangeClauses } from '@/database/dayKeyQuery';
import Food from '@/database/models/Food';
import NutritionLog, { type MealType } from '@/database/models/NutritionLog';
import { NutritionService } from '@/database/services/NutritionService';
import { dayKeyRange, dayKeyRangeForLocalDate, utcDayKeyFromLocalDate } from '@/utils/calendarDate';
import { handleError } from '@/utils/handleError';

export interface UseNutritionLogsParams {
  mode?: 'daily' | 'range' | 'recent' | 'recent-logs' | 'meal-type';
  date?: Date;
  startDate?: Date;
  endDate?: Date;
  mealType?: MealType;
  initialLimit?: number;
  batchSize?: number;
  getAll?: boolean;
  enableReactivity?: boolean;
  visible?: boolean;
  sortBy?: 'date' | 'created_at' | 'updated_at';
  sortOrder?: 'asc' | 'desc';
}

export type UseNutritionLogsResultBasic = {
  logs: NutritionLog[];
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  loadMore: () => Promise<void>;
  refresh: () => Promise<void>;
  totalCount?: number;
};

export type UseNutritionLogsResultRecent = {
  recentFoods: { food: Food; lastGramWeight: number }[];
  isLoading: boolean;
  refresh: () => Promise<void>;
};

export type UseNutritionLogsResultRecentLogs = {
  recentNutritionLogs: {
    log: NutritionLog;
    food: Food | null;
    nutrients: {
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
      fiber: number;
      alcohol: number;
    };
    gramWeight: number;
    displayName: string;
  }[];
  isLoading: boolean;
  refresh: () => Promise<void>;
};

export type UseNutritionLogsResultDaily = {
  logs: NutritionLog[];
  dailyNutrients: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
    alcohol: number;
    byMealType: Record<
      MealType,
      {
        calories: number;
        protein: number;
        carbs: number;
        fat: number;
        fiber: number;
        alcohol: number;
      }
    >;
  };
  isLoading: boolean;
  refresh: () => Promise<void>;
  totalCount?: number;
};

export type UseNutritionLogsResultRange = {
  logs: NutritionLog[];
  rangeNutrients: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
    dailyAverages: {
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
      fiber: number;
    };
  };
  isLoading: boolean;
  refresh: () => Promise<void>;
};

export type UseNutritionLogsResult =
  | UseNutritionLogsResultBasic
  | UseNutritionLogsResultDaily
  | UseNutritionLogsResultRange
  | UseNutritionLogsResultRecent
  | UseNutritionLogsResultRecentLogs;

type NutritionLogSortBy = NonNullable<UseNutritionLogsParams['sortBy']>;
type NutritionLogSortOrder = NonNullable<UseNutritionLogsParams['sortOrder']>;

const nutritionLogSortFieldMap: Record<NutritionLogSortBy, keyof NutritionLog> = {
  date: 'date',
  created_at: 'createdAt',
  updated_at: 'updatedAt',
};

function compareNutritionLogValues(aValue: unknown, bValue: unknown): number {
  if (aValue == null && bValue == null) {
    return 0;
  }

  if (aValue == null) {
    return -1;
  }

  if (bValue == null) {
    return 1;
  }

  if (typeof aValue === 'string' && typeof bValue === 'string') {
    return aValue.localeCompare(bValue);
  }

  if (aValue > bValue) {
    return 1;
  }

  if (aValue < bValue) {
    return -1;
  }

  return 0;
}

function sortNutritionLogs(
  logsToSort: NutritionLog[],
  sortBy: NutritionLogSortBy,
  sortOrder: NutritionLogSortOrder
): NutritionLog[] {
  const primaryField = nutritionLogSortFieldMap[sortBy];
  const secondaryField = primaryField === 'createdAt' ? 'date' : 'createdAt';
  const direction = sortOrder === 'asc' ? 1 : -1;

  return [...logsToSort].sort((a, b) => {
    const primaryCompare = compareNutritionLogValues(a[primaryField], b[primaryField]);
    if (primaryCompare !== 0) {
      return primaryCompare * direction;
    }

    const secondaryCompare = compareNutritionLogValues(a[secondaryField], b[secondaryField]);
    if (secondaryCompare !== 0) {
      return secondaryCompare * direction;
    }

    return a.id.localeCompare(b.id) * direction;
  });
}

export function useNutritionLogs(
  params: UseNutritionLogsParams & { mode?: 'daily'; date: Date }
): UseNutritionLogsResultDaily;

export function useNutritionLogs(
  params: UseNutritionLogsParams & { mode: 'range'; startDate: Date; endDate: Date }
): UseNutritionLogsResultRange;

export function useNutritionLogs(
  params: UseNutritionLogsParams & { mode: 'recent' }
): UseNutritionLogsResultRecent;

export function useNutritionLogs(
  params: UseNutritionLogsParams & { mode: 'recent-logs' }
): UseNutritionLogsResultRecentLogs;

export function useNutritionLogs(
  params: UseNutritionLogsParams & {
    mode: 'meal-type';
    date: Date;
    mealType: NonNullable<UseNutritionLogsParams['mealType']>;
  }
): UseNutritionLogsResultBasic;

export function useNutritionLogs(params?: UseNutritionLogsParams): UseNutritionLogsResult;

export function useNutritionLogs({
  mode = 'daily',
  date,
  startDate,
  endDate,
  mealType,
  initialLimit = 20,
  batchSize = DEFAULT_BATCH_SIZE,
  getAll = false,
  enableReactivity = true,
  visible = true,
  sortBy = 'date',
  sortOrder = 'desc',
}: UseNutritionLogsParams = {}): UseNutritionLogsResult {
  const defaultDailyNutrients = useMemo(
    () => ({
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
      fiber: 0,
      alcohol: 0,
      byMealType: {
        breakfast: { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, alcohol: 0 },
        lunch: { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, alcohol: 0 },
        dinner: { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, alcohol: 0 },
        snack: { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, alcohol: 0 },
        other: { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, alcohol: 0 },
      },
    }),
    []
  );

  const [logs, setLogs] = useState<NutritionLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [currentOffset, setCurrentOffset] = useState(0);
  const [totalCount, setTotalCount] = useState<number | undefined>();

  const [recentFoods, setRecentFoods] = useState<{ food: Food; lastGramWeight: number }[]>([]);

  const [recentNutritionLogs, setRecentNutritionLogs] = useState<
    {
      log: NutritionLog;
      food: Food | null;
      nutrients: {
        calories: number;
        protein: number;
        carbs: number;
        fat: number;
        fiber: number;
        alcohol: number;
      };
      gramWeight: number;
      displayName: string;
    }[]
  >([]);

  const [dailyNutrients, setDailyNutrients] = useState(defaultDailyNutrients);

  const [rangeNutrients, setRangeNutrients] = useState<
    | {
        calories: number;
        protein: number;
        carbs: number;
        fat: number;
        fiber: number;
        dailyAverages: {
          calories: number;
          protein: number;
          carbs: number;
          fat: number;
          fiber: number;
        };
      }
    | undefined
  >();

  const loadInitialLogs = useCallback(async () => {
    if (!visible) {
      setIsLoading(false);
      setLogs([]);
      setRecentFoods([]);
      setRecentNutritionLogs([]);
      setDailyNutrients(defaultDailyNutrients);
      setRangeNutrients(undefined);
      return;
    }

    setIsLoading(true);
    setCurrentOffset(0);

    try {
      let logsList: NutritionLog[];

      if (mode === 'daily' && date) {
        logsList = sortNutritionLogs(
          await NutritionService.getNutritionLogsForDate(date),
          sortBy,
          sortOrder
        );
        setHasMore(false);

        const nutrients = await NutritionService.getDailyNutrients(date);
        setDailyNutrients(nutrients);

        let allLogsCount = 0;
        try {
          allLogsCount = await database
            .get<NutritionLog>('nutrition_logs')
            .query(Q.where('deleted_at', Q.eq(null)))
            .fetchCount();
        } catch (error) {
          const message = error instanceof Error ? error.message : '';
          const isResetError =
            message.includes('database is being reset') || message.includes('underlyingAdapter');
          if (isResetError) {
            await new Promise((resolve) => setTimeout(resolve, 200));
            allLogsCount = await database
              .get<NutritionLog>('nutrition_logs')
              .query(Q.where('deleted_at', Q.eq(null)))
              .fetchCount();
          } else {
            throw error;
          }
        }

        setTotalCount(allLogsCount);
      } else if (mode === 'range' && startDate && endDate) {
        logsList = sortNutritionLogs(
          await NutritionService.getNutritionLogsForDateRange(startDate, endDate),
          sortBy,
          sortOrder
        );
        setHasMore(false);

        const nutrients = await NutritionService.getRangeNutrients(startDate, endDate);
        setRangeNutrients(nutrients);
      } else if (mode === 'meal-type' && date && mealType) {
        logsList = sortNutritionLogs(
          await NutritionService.getNutritionLogsForMeal(date, mealType),
          sortBy,
          sortOrder
        );
        setHasMore(false);
      } else if (mode === 'recent') {
        const recent = await NutritionService.getRecentFoods(initialLimit, date, mealType);
        setRecentFoods(recent);
        logsList = [];
        setHasMore(false);
      } else if (mode === 'recent-logs') {
        const recent = await NutritionService.getRecentNutritionLogs(initialLimit, date);
        setRecentNutritionLogs(recent);
        logsList = [];
        setHasMore(false);
      } else {
        const allLogs = sortNutritionLogs(
          await NutritionService.getNutritionLogsForDateRange(new Date(0), new Date()),
          sortBy,
          sortOrder
        );

        if (getAll) {
          logsList = allLogs;
          setHasMore(false);
        } else {
          logsList = allLogs.slice(0, initialLimit);
          setHasMore(allLogs.length > initialLimit);
          setCurrentOffset(initialLimit);
        }
      }

      setLogs(logsList);

      if (!['daily', 'range', 'meal-type', 'recent', 'recent-logs'].includes(mode)) {
        const allLogs = await NutritionService.getNutritionLogsForDateRange(
          new Date(0),
          new Date()
        );
        setTotalCount(allLogs.length);
      }
    } catch (err) {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      handleError(err, 'useNutritionLogs.loadLogs');
      console.error('Error loading nutrition logs:', err);
      setLogs([]);
      setHasMore(false);
    } finally {
      setIsLoading(false);
    }
  }, [
    visible,
    defaultDailyNutrients,
    mode,
    date,
    startDate,
    endDate,
    mealType,
    initialLimit,
    getAll,
    sortBy,
    sortOrder,
  ]);

  const loadMore = useCallback(async () => {
    if (
      isLoadingMore ||
      !hasMore ||
      !visible ||
      getAll ||
      mode === 'daily' ||
      mode === 'range' ||
      mode === 'meal-type' ||
      mode === 'recent' ||
      mode === 'recent-logs'
    ) {
      return;
    }

    setIsLoadingMore(true);

    await new Promise<void>((resolve) => setTimeout(resolve, 1));

    try {
      const allLogs = sortNutritionLogs(
        await NutritionService.getNutritionLogsForDateRange(new Date(0), new Date()),
        sortBy,
        sortOrder
      );
      const moreLogs = allLogs.slice(currentOffset, currentOffset + batchSize);

      if (moreLogs.length === 0) {
        setHasMore(false);
        setIsLoadingMore(false);
        return;
      }

      setLogs((prev) => [...prev, ...moreLogs]);

      const newOffset = currentOffset + moreLogs.length;
      setCurrentOffset(newOffset);

      if (moreLogs.length < batchSize) {
        setHasMore(false);
      } else {
        setHasMore(newOffset < allLogs.length);
      }
    } catch (err) {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      handleError(err, 'useNutritionLogs.loadMoreLogs');
      console.error('Error loading more nutrition logs:', err);
      setHasMore(false);
    } finally {
      setIsLoadingMore(false);
    }
  }, [isLoadingMore, hasMore, visible, currentOffset, batchSize, mode, getAll, sortBy, sortOrder]);

  const refresh = useCallback(async () => {
    if (isLoading) {
      return;
    }

    await loadInitialLogs();
  }, [loadInitialLogs, isLoading]);

  const onRefresh = useEffectEvent(refresh);

  const hasLoadedInitial = useRef(false);

  useEffect(() => {
    hasLoadedInitial.current = false;

    if (!enableReactivity || !visible) {
      if (visible && !hasLoadedInitial.current) {
        // eslint-disable-next-line @typescript-eslint/no-floating-promises
        loadInitialLogs();
        hasLoadedInitial.current = true;
      }

      return;
    }

    let query = database
      .get<NutritionLog>('nutrition_logs')
      .query(Q.where('deleted_at', Q.eq(null)));

    if (mode === 'daily' && date) {
      query = query.extend(...dayRangeClauses(dayKeyRangeForLocalDate(date)));
    } else if (mode === 'range' && startDate && endDate) {
      query = query.extend(
        ...dayRangeClauses(
          dayKeyRange(utcDayKeyFromLocalDate(startDate), utcDayKeyFromLocalDate(endDate))
        )
      );
    } else if (mode === 'meal-type' && date && mealType) {
      query = query.extend(
        ...dayRangeClauses(dayKeyRangeForLocalDate(date)),
        Q.where('type', mealType)
      );
    } else if (mode === 'recent' || mode === 'recent-logs') {
      if (date) {
        query = query.extend(...dayRangeClauses(dayKeyRangeForLocalDate(date)));
      }
    } else {
      if (!hasLoadedInitial.current) {
        // eslint-disable-next-line @typescript-eslint/no-floating-promises
        loadInitialLogs();
        hasLoadedInitial.current = true;
      }

      return;
    }

    const subscription = query.observe().subscribe({
      next: () => {
        if (hasLoadedInitial.current) {
          // eslint-disable-next-line @typescript-eslint/no-floating-promises
          onRefresh();
        }
      },
      error: (err) => {
        console.error('Error observing nutrition logs:', err);
      },
    });

    const runInitial = () => {
      void loadInitialLogs();
    };

    runInitial();
    hasLoadedInitial.current = true;

    return () => subscription.unsubscribe();
  }, [enableReactivity, visible, mode, date, startDate, endDate, mealType, loadInitialLogs]);

  const basicResult = useMemo(
    () => ({
      logs,
      isLoading,
      isLoadingMore,
      hasMore,
      loadMore,
      refresh,
      totalCount,
    }),
    [logs, isLoading, isLoadingMore, hasMore, loadMore, refresh, totalCount]
  );

  const recentResult = useMemo(
    () => ({
      recentFoods,
      isLoading,
      refresh,
    }),
    [recentFoods, isLoading, refresh]
  );

  const recentLogsResult = useMemo(
    () => ({
      recentNutritionLogs,
      isLoading,
      refresh,
    }),
    [recentNutritionLogs, isLoading, refresh]
  );

  const dailyResult = useMemo(
    () => ({
      logs,
      dailyNutrients,
      isLoading,
      refresh,
      totalCount,
    }),
    [logs, dailyNutrients, isLoading, refresh, totalCount]
  );

  const rangeResult = useMemo(
    () => ({
      logs,
      rangeNutrients: rangeNutrients!,
      isLoading,
      refresh,
    }),
    [logs, rangeNutrients, isLoading, refresh]
  );

  if (mode === 'daily') {
    return dailyResult as UseNutritionLogsResult;
  } else if (mode === 'range') {
    return rangeResult as UseNutritionLogsResult;
  } else if (mode === 'recent') {
    return recentResult as UseNutritionLogsResult;
  } else if (mode === 'recent-logs') {
    return recentLogsResult as UseNutritionLogsResult;
  } else {
    return basicResult as UseNutritionLogsResult;
  }
}

export default useNutritionLogs;
