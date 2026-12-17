import { Q } from '@nozbe/watermelondb';
import type { Locale } from 'date-fns';
import type { TFunction } from 'i18next';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { DEFAULT_BATCH_SIZE } from '@/constants/database';
import { database } from '@/database';
import WorkoutLog from '@/database/models/WorkoutLog';
import { WorkoutAnalytics } from '@/database/services/WorkoutAnalytics';
import { WorkoutService } from '@/database/services/WorkoutService';
import i18n from '@/lang/lang';
import { type Theme } from '@/theme';
import { formatAppInteger } from '@/utils/formatAppNumber';
import { formatRelativeDay } from '@/utils/formatDateLabels';
import { handleError } from '@/utils/handleError';
import {
  calculateDateRange,
  filterWorkoutsBySearch,
  groupWorkoutsByMonth,
  mergeWorkoutSections,
  processWorkouts,
  type WorkoutFilters,
  type WorkoutHistorySection,
} from '@/utils/workoutHistory';

import { useDateFnsLocale } from './useDateFnsLocale';
import { useSettings } from './useSettings';
import { useTheme } from './useTheme';

export type ProcessedRecentWorkout = {
  id: string;
  name: string;
  date: string;
  duration: string;
  calories: number;
  prs: number | null;
  image: any;
  imageBgColor: string;
};

export interface UseWorkoutHistoryParams {
  initialLimit?: number;
  batchSize?: number;
  filters?: WorkoutFilters;
  groupByMonth?: boolean;
  enableReactivity?: boolean;
  visible?: boolean;
  skipPRDetection?: boolean;
  templateId?: string;
}

export type UseWorkoutHistoryResultFlat = {
  workouts: ProcessedRecentWorkout[];
  sections?: never;
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  loadMore: () => Promise<void>;
};

export type UseWorkoutHistoryResultGrouped = {
  workouts?: never;
  sections: WorkoutHistorySection[];
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  loadMore: () => Promise<void>;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  filters: WorkoutFilters;
  handleApplyFilters: (filters: Partial<WorkoutFilters>) => void;
  handleClearFilters: () => void;
};

export type UseWorkoutHistoryResult = UseWorkoutHistoryResultFlat | UseWorkoutHistoryResultGrouped;

function formatDurationForRecentWorkout(minutes: number): string {
  const loc = i18n.resolvedLanguage ?? i18n.language;
  if (minutes < 60) {
    return i18n.t('common.duration.minutesOnly', { minutes: formatAppInteger(loc, minutes) });
  }

  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins > 0
    ? i18n.t('common.duration.hoursMinutes', {
        hours: formatAppInteger(loc, hours),
        minutes: formatAppInteger(loc, mins),
      })
    : i18n.t('common.duration.hoursOnly', { hours: formatAppInteger(loc, hours) });
}

async function processWorkoutSimple(
  workout: WorkoutLog,
  t: TFunction,
  locale: Locale,
  theme: Theme,
  skipPRDetection: boolean = false
): Promise<ProcessedRecentWorkout> {
  const durationMinutes =
    workout.completedAt && workout.startedAt
      ? Math.round((workout.completedAt - workout.startedAt) / 60000)
      : 0;

  let prCount: number | null = null;
  if (!skipPRDetection) {
    const prs = await WorkoutAnalytics.detectPersonalRecords(workout);
    prCount = prs.length > 0 ? prs.length : null;
  }

  const dateTimestamp = workout.startedAt || workout.completedAt || Date.now();
  const dateStr = formatRelativeDay(dateTimestamp, t, locale);

  return {
    id: workout.id,
    name: workout.workoutName ?? '',
    date: dateStr,
    duration: formatDurationForRecentWorkout(durationMinutes),
    calories: workout.caloriesBurned || 0,
    prs: prCount,
    image: require('../assets/musclog-icon-fallback.webp'),
    imageBgColor: theme.colors.background.imageLight,
  };
}

function defaultWorkoutFilters(templateId: string | undefined): WorkoutFilters {
  return {
    workoutType: 'all',
    dateRange: templateId ? 'all' : '30',
    muscleGroups: [],
    minDuration: 0,
  };
}

export function useWorkoutHistory(
  params: UseWorkoutHistoryParams & { groupByMonth: true }
): UseWorkoutHistoryResultGrouped;

export function useWorkoutHistory(
  params?: UseWorkoutHistoryParams & { groupByMonth?: false }
): UseWorkoutHistoryResultFlat;

export function useWorkoutHistory({
  initialLimit = 2,
  batchSize = DEFAULT_BATCH_SIZE,
  filters,
  groupByMonth = false,
  enableReactivity = true,
  visible = true,
  skipPRDetection = false,
  templateId,
}: UseWorkoutHistoryParams = {}): UseWorkoutHistoryResult {
  const { t } = useTranslation();
  const { units, energyUnit } = useSettings();
  const theme = useTheme();
  const dateFnsLocale = useDateFnsLocale();

  const [workouts, setWorkouts] = useState<ProcessedRecentWorkout[]>([]);

  const [sections, setSections] = useState<WorkoutHistorySection[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  const requestIdRef = useRef(0);
  const isLoadingMoreRef = useRef(false);
  const isLoadingRef = useRef(false);
  const offsetRef = useRef(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [workoutFilters, setWorkoutFilters] = useState<WorkoutFilters>(
    filters ?? defaultWorkoutFilters(templateId)
  );

  const fetchLogs = useCallback(
    (
      timeframe: { startDate: number; endDate: number } | undefined,
      limit: number,
      offset: number
    ) =>
      templateId
        ? WorkoutService.getWorkoutLogsByTemplate(templateId, { timeframe, limit, offset })
        : WorkoutService.getWorkoutHistory(timeframe, limit, offset),
    [templateId]
  );

  const loadInitialWorkouts = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    isLoadingMoreRef.current = false;
    setIsLoadingMore(false);

    if (!visible) {
      isLoadingRef.current = false;
      offsetRef.current = 0;
      setIsLoading(false);
      if (groupByMonth) {
        setSections([]);
      } else {
        setWorkouts([]);
      }

      return;
    }

    isLoadingRef.current = true;
    setIsLoading(true);
    offsetRef.current = 0;
    setHasMore(true);

    try {
      const timeframe = workoutFilters?.dateRange
        ? calculateDateRange(workoutFilters.dateRange)
        : undefined;

      const workoutLogs = await fetchLogs(timeframe, initialLimit, 0);
      if (requestId !== requestIdRef.current) {
        return;
      }

      if (workoutLogs.length === 0) {
        if (groupByMonth) {
          setSections([]);
        } else {
          setWorkouts([]);
        }

        setHasMore(false);
        return;
      }

      if (groupByMonth && workoutFilters) {
        const validWorkouts = await processWorkouts(
          workoutLogs,
          workoutFilters,
          t,
          units,
          theme,
          energyUnit
        );
        if (requestId !== requestIdRef.current) {
          return;
        }

        const groupedSections = groupWorkoutsByMonth(validWorkouts);
        setSections(groupedSections);
      } else {
        const processedWorkouts = await Promise.all(
          workoutLogs.map((workout) =>
            processWorkoutSimple(workout, t, dateFnsLocale, theme, skipPRDetection)
          )
        );
        if (requestId !== requestIdRef.current) {
          return;
        }

        setWorkouts(processedWorkouts);
      }

      offsetRef.current = initialLimit;

      if (workoutLogs.length < initialLimit) {
        setHasMore(false);
      } else {
        const nextBatch = await fetchLogs(timeframe, 1, initialLimit);
        if (requestId !== requestIdRef.current) {
          return;
        }

        setHasMore(nextBatch.length > 0);
      }
    } catch (err) {
      if (requestId !== requestIdRef.current) {
        return;
      }

      handleError(err, 'useWorkoutHistory.loadHistory');
      console.error('Error loading workout history:', err);
      if (groupByMonth) {
        setSections([]);
      } else {
        setWorkouts([]);
      }

      setHasMore(false);
    } finally {
      if (requestId === requestIdRef.current) {
        isLoadingRef.current = false;
        setIsLoading(false);
      }
    }
  }, [
    visible,
    groupByMonth,
    workoutFilters,
    initialLimit,
    t,
    units,
    energyUnit,
    theme,
    dateFnsLocale,
    skipPRDetection,
    fetchLogs,
  ]);

  const loadMore = useCallback(async () => {
    if (isLoadingMoreRef.current || isLoadingMore || isLoadingRef.current || !hasMore || !visible) {
      return;
    }

    const requestId = requestIdRef.current;
    isLoadingMoreRef.current = true;
    setIsLoadingMore(true);

    await new Promise<void>((resolve) => setTimeout(resolve, 1));
    if (requestId !== requestIdRef.current) {
      return;
    }

    try {
      const timeframe = workoutFilters?.dateRange
        ? calculateDateRange(workoutFilters.dateRange)
        : undefined;

      const requestOffset = offsetRef.current;
      const workoutLogs = await fetchLogs(timeframe, batchSize, requestOffset);
      if (requestId !== requestIdRef.current) {
        return;
      }

      if (workoutLogs.length === 0) {
        setHasMore(false);
        return;
      }

      if (groupByMonth && workoutFilters) {
        const validWorkouts = await processWorkouts(
          workoutLogs,
          workoutFilters,
          t,
          units,
          theme,
          energyUnit
        );
        if (requestId !== requestIdRef.current) {
          return;
        }

        if (validWorkouts.length > 0) {
          setSections((prev) => mergeWorkoutSections(prev, validWorkouts));
        }
      } else {
        const processedWorkouts = await Promise.all(
          workoutLogs.map((workout) =>
            processWorkoutSimple(workout, t, dateFnsLocale, theme, skipPRDetection)
          )
        );
        if (requestId !== requestIdRef.current) {
          return;
        }

        setWorkouts((prev) => [...prev, ...processedWorkouts]);
      }

      const newOffset = requestOffset + workoutLogs.length;
      offsetRef.current = newOffset;

      if (workoutLogs.length < batchSize) {
        setHasMore(false);
      } else {
        const nextBatch = await fetchLogs(timeframe, 1, newOffset);
        if (requestId !== requestIdRef.current) {
          return;
        }

        setHasMore(nextBatch.length > 0);
      }
    } catch (err) {
      if (requestId !== requestIdRef.current) {
        return;
      }

      handleError(err, 'useWorkoutHistory.loadMoreWorkouts');
      console.error('Error loading more workouts:', err);
      setHasMore(false);
    } finally {
      if (requestId === requestIdRef.current) {
        isLoadingMoreRef.current = false;
        setIsLoadingMore(false);
      }
    }
  }, [
    isLoadingMore,
    hasMore,
    visible,
    workoutFilters,
    batchSize,
    groupByMonth,
    t,
    units,
    energyUnit,
    theme,
    dateFnsLocale,
    skipPRDetection,
    fetchLogs,
  ]);

  const handleApplyFilters = useCallback((newFilters: Partial<WorkoutFilters>) => {
    setWorkoutFilters((prev) => ({
      workoutType: newFilters.workoutType ?? prev.workoutType ?? 'all',
      dateRange: newFilters.dateRange ?? prev.dateRange ?? '30',
      muscleGroups: newFilters.muscleGroups ?? prev.muscleGroups ?? [],
      minDuration: newFilters.minDuration ?? prev.minDuration ?? 0,
    }));
  }, []);

  const handleClearFilters = useCallback(() => {
    setWorkoutFilters(defaultWorkoutFilters(templateId));
  }, [templateId]);

  useEffect(() => {
    if (!visible || !groupByMonth) {
      return;
    }

    const run = () => {
      void loadInitialWorkouts();
    };

    run();

    return () => {
      requestIdRef.current += 1;
      isLoadingMoreRef.current = false;
      isLoadingRef.current = false;
    };
  }, [visible, workoutFilters, loadInitialWorkouts, groupByMonth]);

  useEffect(() => {
    if (!enableReactivity || !visible) {
      if (visible) {
        const run = () => {
          void loadInitialWorkouts();
        };

        run();
      }

      return () => {
        requestIdRef.current += 1;
        isLoadingMoreRef.current = false;
        isLoadingRef.current = false;
      };
    }

    const query = database
      .get<WorkoutLog>('workout_logs')
      .query(
        Q.where('completed_at', Q.notEq(null)),
        Q.where('deleted_at', Q.eq(null)),
        Q.sortBy('completed_at', Q.desc),
        Q.take(1)
      );

    const subscription = query.observe().subscribe({
      next: () => {
        void loadInitialWorkouts();
      },
      error: (err) => {
        console.error('Error observing workout history:', err);
      },
    });

    const runInit = () => {
      void loadInitialWorkouts();
    };

    runInit();

    return () => {
      subscription.unsubscribe();
      requestIdRef.current += 1;
      isLoadingMoreRef.current = false;
      isLoadingRef.current = false;
    };
  }, [enableReactivity, visible, loadInitialWorkouts]);

  const filteredSections = useMemo(() => {
    if (!groupByMonth || !searchQuery) {
      return sections;
    }

    return filterWorkoutsBySearch(sections, searchQuery);
  }, [groupByMonth, sections, searchQuery]);

  useEffect(() => {
    if (
      !groupByMonth ||
      !visible ||
      isLoading ||
      !hasMore ||
      isLoadingMore ||
      (searchQuery.trim().length === 0 && filteredSections.length > 0)
    ) {
      return;
    }

    const timeout = setTimeout(() => void loadMore(), 0);
    return () => clearTimeout(timeout);
  }, [
    groupByMonth,
    visible,
    isLoading,
    hasMore,
    isLoadingMore,
    searchQuery,
    filteredSections,
    loadMore,
  ]);

  const flatResult = useMemo(
    () => ({
      workouts: workouts,
      isLoading,
      isLoadingMore,
      hasMore,
      loadMore,
    }),
    [workouts, isLoading, isLoadingMore, hasMore, loadMore]
  );

  const groupedResult = useMemo(
    () => ({
      sections: filteredSections,
      isLoading,
      isLoadingMore,
      hasMore,
      loadMore,
      searchQuery,
      setSearchQuery,
      filters: workoutFilters,
      handleApplyFilters,
      handleClearFilters,
    }),
    [
      filteredSections,
      isLoading,
      isLoadingMore,
      hasMore,
      loadMore,
      searchQuery,
      workoutFilters,
      handleApplyFilters,
      handleClearFilters,
    ]
  );

  return (groupByMonth ? groupedResult : flatResult) as UseWorkoutHistoryResult;
}
