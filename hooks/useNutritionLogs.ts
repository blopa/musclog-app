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
import { inBackground } from '@/utils/inBackground';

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

type LoadRequest = {
  visible: boolean;
  mode: NonNullable<UseNutritionLogsParams['mode']>;
  date?: Date;
  startDate?: Date;
  endDate?: Date;
  mealType?: MealType;
  initialLimit: number;
  getAll: boolean;
  sortBy: NutritionLogSortBy;
  sortOrder: NutritionLogSortOrder;
};

type LoadResult = {
  logs: NutritionLog[];
  hasMore: boolean;
  offset: number;
  totalCount?: number;
  dailyNutrients?: UseNutritionLogsResultDaily['dailyNutrients'];
  rangeNutrients?: UseNutritionLogsResultRange['rangeNutrients'];
  recentFoods?: UseNutritionLogsResultRecent['recentFoods'];
  recentNutritionLogs?: UseNutritionLogsResultRecentLogs['recentNutritionLogs'];
};

const FAILED_LOAD: LoadResult = { logs: [], hasMore: false, offset: 0 };

const MODES_WITHOUT_TOTAL_COUNT = ['daily', 'range', 'meal-type', 'recent', 'recent-logs'];

async function countLiveNutritionLogs(): Promise<number> {
  const count = () =>
    database
      .get<NutritionLog>('nutrition_logs')
      .query(Q.where('deleted_at', Q.eq(null)))
      .fetchCount();

  try {
    return await count();
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    const isResetError =
      message.includes('database is being reset') || message.includes('underlyingAdapter');
    if (!isResetError) {
      throw error;
    }

    await new Promise((resolve) => setTimeout(resolve, 200));
    return count();
  }
}

async function readNutritionLogs(request: LoadRequest): Promise<LoadResult> {
  const { mode, date, startDate, endDate, mealType, initialLimit, getAll, sortBy, sortOrder } =
    request;

  if (mode === 'daily' && date) {
    const logs = sortNutritionLogs(
      await NutritionService.getNutritionLogsForDate(date),
      sortBy,
      sortOrder
    );
    const dailyNutrients = await NutritionService.getDailyNutrients(date);
    const totalCount = await countLiveNutritionLogs();

    return { logs, hasMore: false, offset: 0, dailyNutrients, totalCount };
  }

  if (mode === 'range' && startDate && endDate) {
    const logs = sortNutritionLogs(
      await NutritionService.getNutritionLogsForDateRange(startDate, endDate),
      sortBy,
      sortOrder
    );
    const rangeNutrients = await NutritionService.getRangeNutrients(startDate, endDate);

    return { logs, hasMore: false, offset: 0, rangeNutrients };
  }

  if (mode === 'meal-type' && date && mealType) {
    const logs = sortNutritionLogs(
      await NutritionService.getNutritionLogsForMeal(date, mealType),
      sortBy,
      sortOrder
    );

    return { logs, hasMore: false, offset: 0 };
  }

  if (mode === 'recent') {
    const recentFoods = await NutritionService.getRecentFoods(initialLimit, date, mealType);

    return { logs: [], hasMore: false, offset: 0, recentFoods };
  }

  if (mode === 'recent-logs') {
    const recentNutritionLogs = await NutritionService.getRecentNutritionLogs(initialLimit, date);

    return { logs: [], hasMore: false, offset: 0, recentNutritionLogs };
  }

  const allLogs = sortNutritionLogs(
    await NutritionService.getNutritionLogsForDateRange(new Date(0), new Date()),
    sortBy,
    sortOrder
  );
  const totalCount = MODES_WITHOUT_TOTAL_COUNT.includes(mode) ? undefined : allLogs.length;

  if (getAll) {
    return { logs: allLogs, hasMore: false, offset: 0, totalCount };
  }

  return {
    logs: allLogs.slice(0, initialLimit),
    hasMore: allLogs.length > initialLimit,
    offset: initialLimit,
    totalCount,
  };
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

  const request = useMemo<LoadRequest>(
    () => ({
      visible,
      mode,
      date,
      startDate,
      endDate,
      mealType,
      initialLimit,
      getAll,
      sortBy,
      sortOrder,
    }),
    [visible, mode, date, startDate, endDate, mealType, initialLimit, getAll, sortBy, sortOrder]
  );

  const [logs, setLogs] = useState<NutritionLog[]>([]);
  const [hasPendingLoad, setHasPendingLoad] = useState(true);
  const [loadedRequest, setLoadedRequest] = useState<LoadRequest | null>(null);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [currentOffset, setCurrentOffset] = useState(0);
  const [totalCount, setTotalCount] = useState<number | undefined>();
  const [recentFoods, setRecentFoods] = useState<UseNutritionLogsResultRecent['recentFoods']>([]);
  const [recentNutritionLogs, setRecentNutritionLogs] = useState<
    UseNutritionLogsResultRecentLogs['recentNutritionLogs']
  >([]);
  const [dailyNutrients, setDailyNutrients] = useState(defaultDailyNutrients);
  const [rangeNutrients, setRangeNutrients] = useState<
    UseNutritionLogsResultRange['rangeNutrients'] | undefined
  >();
  const latestLoadRef = useRef(0);

  const isLoading = hasPendingLoad || (visible && loadedRequest !== request);

  const loadInitialLogs = useCallback(async (target: LoadRequest) => {
    const loadId = ++latestLoadRef.current;
    let result = FAILED_LOAD;

    try {
      result = await readNutritionLogs(target);
    } catch (err) {
      handleError(err, 'useNutritionLogs.loadLogs');
      console.error('Error loading nutrition logs:', err);
    }

    if (loadId !== latestLoadRef.current) {
      return;
    }

    setLogs(result.logs);
    setHasMore(result.hasMore);
    setCurrentOffset(result.offset);

    if (result.totalCount !== undefined) {
      setTotalCount(result.totalCount);
    }

    if (result.dailyNutrients) {
      setDailyNutrients(result.dailyNutrients);
    }

    if (result.rangeNutrients) {
      setRangeNutrients(result.rangeNutrients);
    }

    if (result.recentFoods) {
      setRecentFoods(result.recentFoods);
    }

    if (result.recentNutritionLogs) {
      setRecentNutritionLogs(result.recentNutritionLogs);
    }

    setHasPendingLoad(false);
    setLoadedRequest(target);
  }, []);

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

    if (!visible) {
      latestLoadRef.current += 1;
      setLogs([]);
      setRecentFoods([]);
      setRecentNutritionLogs([]);
      setDailyNutrients(defaultDailyNutrients);
      setRangeNutrients(undefined);
      setHasPendingLoad(false);
      return;
    }

    setHasPendingLoad(true);
    await loadInitialLogs(request);
  }, [isLoading, visible, defaultDailyNutrients, loadInitialLogs, request]);

  const onRefresh = useEffectEvent(refresh);

  const hasLoadedInitial = useRef(false);

  useEffect(() => {
    hasLoadedInitial.current = false;

    if (!request.visible) {
      return;
    }

    const load = () => {
      inBackground(loadInitialLogs(request), 'useNutritionLogs.load');
      hasLoadedInitial.current = true;
    };

    if (!enableReactivity) {
      load();
      return;
    }

    let query = database
      .get<NutritionLog>('nutrition_logs')
      .query(Q.where('deleted_at', Q.eq(null)));

    if (request.mode === 'daily' && request.date) {
      query = query.extend(...dayRangeClauses(dayKeyRangeForLocalDate(request.date)));
    } else if (request.mode === 'range' && request.startDate && request.endDate) {
      query = query.extend(
        ...dayRangeClauses(
          dayKeyRange(
            utcDayKeyFromLocalDate(request.startDate),
            utcDayKeyFromLocalDate(request.endDate)
          )
        )
      );
    } else if (request.mode === 'meal-type' && request.date && request.mealType) {
      query = query.extend(
        ...dayRangeClauses(dayKeyRangeForLocalDate(request.date)),
        Q.where('type', request.mealType)
      );
    } else if (request.mode === 'recent' || request.mode === 'recent-logs') {
      if (request.date) {
        query = query.extend(...dayRangeClauses(dayKeyRangeForLocalDate(request.date)));
      }
    } else {
      load();
      return;
    }

    const subscription = query.observe().subscribe({
      next: () => {
        if (hasLoadedInitial.current) {
          void onRefresh();
        }
      },
      error: (err) => {
        console.error('Error observing nutrition logs:', err);
      },
    });

    load();

    return () => subscription.unsubscribe();
  }, [enableReactivity, request, loadInitialLogs]);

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
