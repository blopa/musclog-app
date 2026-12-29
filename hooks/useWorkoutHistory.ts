import { Q } from '@nozbe/watermelondb';
import type { Locale } from 'date-fns';
import type { TFunction } from 'i18next';
import { formatAppInteger } from 'platework/src/utils/formatAppNumber';
import { useCallback, useEffect, useEffectEvent, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { DEFAULT_BATCH_SIZE } from '@/constants/database';
import { database } from '@/database';
import WorkoutLog from '@/database/models/WorkoutLog';
import { WorkoutAnalytics } from '@/database/services/WorkoutAnalytics';
import { WorkoutService } from '@/database/services/WorkoutService';
import { isStaleRequest, useRequestSequence } from '@/hooks/useRequestSequence';
import i18n from '@/lang/lang';
import { type Theme } from '@/theme';
import { formatRelativeDay } from '@/utils/formatDateLabels';
import { handleError } from '@/utils/handleError';
import { DEFAULT_HISTORY_PERIOD } from '@/utils/historyPeriod';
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
  refresh: () => void;
};

export type UseWorkoutHistoryResultGrouped = {
  workouts?: never;
  sections: WorkoutHistorySection[];
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  loadMore: () => Promise<void>;
  refresh: () => void;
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
    dateRange: templateId ? 'ALL' : DEFAULT_HISTORY_PERIOD,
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
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  const requests = useRequestSequence();
  const [refreshVersion, setRefreshVersion] = useState(0);
  const refresh = useCallback(() => setRefreshVersion((version) => version + 1), []);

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

  const loadInitialWorkouts = useCallback(
    async (retainPages = false) => {
      const previousOffset = requests.offset();
      const limit = retainPages ? Math.max(initialLimit, previousOffset) : initialLimit;
      const ticket = requests.startInitial();
      setIsLoadingMore(false);
      setIsRefreshing(retainPages);

      if (retainPages) {
        // Another save can arrive while a refresh is in flight. Keep the loaded window
        // even though the new ticket invalidates the previous request.
        requests.setOffset(previousOffset);
      }

      if (!visible) {
        ticket.done();
        setIsLoading(false);
        if (groupByMonth) {
          setSections([]);
        } else {
          setWorkouts([]);
        }

        return;
      }

      if (!retainPages) {
        setIsLoading(true);
        setHasMore(true);
      }

      try {
        const timeframe = workoutFilters?.dateRange
          ? calculateDateRange(workoutFilters.dateRange)
          : undefined;

        const workoutLogs = ticket.ensure(await fetchLogs(timeframe, limit, 0));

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
          const validWorkouts = ticket.ensure(
            await processWorkouts(workoutLogs, workoutFilters, t, units, theme, energyUnit)
          );

          const groupedSections = groupWorkoutsByMonth(validWorkouts);
          setSections(groupedSections);
        } else {
          const processedWorkouts = ticket.ensure(
            await Promise.all(
              workoutLogs.map((workout) =>
                processWorkoutSimple(workout, t, dateFnsLocale, theme, skipPRDetection)
              )
            )
          );

          setWorkouts(processedWorkouts);
        }

        requests.setOffset(workoutLogs.length);

        if (workoutLogs.length < limit) {
          setHasMore(false);
        } else {
          const nextBatch = ticket.ensure(await fetchLogs(timeframe, 1, limit));
          setHasMore(nextBatch.length > 0);
        }
      } catch (err) {
        if (isStaleRequest(err)) {
          return;
        }

        handleError(err, 'useWorkoutHistory.loadHistory');
        console.error('Error loading workout history:', err);
        if (retainPages) {
          return;
        }

        if (groupByMonth) {
          setSections([]);
        } else {
          setWorkouts([]);
        }

        setHasMore(false);
      } finally {
        if (ticket.isCurrent()) {
          ticket.done();
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [
      requests,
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
    ]
  );

  const loadMore = useCallback(async () => {
    if (!hasMore || !visible) {
      return;
    }

    const ticket = requests.startMore();
    if (!ticket) {
      return;
    }

    setIsLoadingMore(true);

    try {
      await new Promise<void>((resolve) => setTimeout(resolve, 1));
      ticket.check();

      const timeframe = workoutFilters?.dateRange
        ? calculateDateRange(workoutFilters.dateRange)
        : undefined;

      const requestOffset = requests.offset();
      const workoutLogs = ticket.ensure(await fetchLogs(timeframe, batchSize, requestOffset));

      if (workoutLogs.length === 0) {
        setHasMore(false);
        return;
      }

      if (groupByMonth && workoutFilters) {
        const validWorkouts = ticket.ensure(
          await processWorkouts(workoutLogs, workoutFilters, t, units, theme, energyUnit)
        );

        if (validWorkouts.length > 0) {
          setSections((prev) => mergeWorkoutSections(prev, validWorkouts));
        }
      } else {
        const processedWorkouts = ticket.ensure(
          await Promise.all(
            workoutLogs.map((workout) =>
              processWorkoutSimple(workout, t, dateFnsLocale, theme, skipPRDetection)
            )
          )
        );

        setWorkouts((prev) => [...prev, ...processedWorkouts]);
      }

      const newOffset = requestOffset + workoutLogs.length;
      requests.setOffset(newOffset);

      if (workoutLogs.length < batchSize) {
        setHasMore(false);
      } else {
        const nextBatch = ticket.ensure(await fetchLogs(timeframe, 1, newOffset));
        setHasMore(nextBatch.length > 0);
      }
    } catch (err) {
      if (isStaleRequest(err)) {
        return;
      }

      handleError(err, 'useWorkoutHistory.loadMoreWorkouts');
      console.error('Error loading more workouts:', err);
      setHasMore(false);
    } finally {
      if (ticket.isCurrent()) {
        ticket.done();
        setIsLoadingMore(false);
      }
    }
  }, [
    requests,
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
      dateRange: newFilters.dateRange ?? prev.dateRange ?? DEFAULT_HISTORY_PERIOD,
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

    return () => requests.cancel();
  }, [requests, visible, workoutFilters, loadInitialWorkouts, groupByMonth]);

  useEffect(() => {
    if (!enableReactivity || !visible) {
      if (visible) {
        const run = () => {
          void loadInitialWorkouts();
        };

        run();
      }

      return () => requests.cancel();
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
      requests.cancel();
    };
  }, [requests, enableReactivity, visible, loadInitialWorkouts]);

  const refreshLoadedWorkouts = useEffectEvent(() => {
    if (visible) {
      void loadInitialWorkouts(true);
    }
  });

  useEffect(() => {
    if (refreshVersion === 0) {
      return;
    }

    const timeout = setTimeout(() => refreshLoadedWorkouts(), 0);
    return () => clearTimeout(timeout);
  }, [refreshVersion]);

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
      isRefreshing ||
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
    isRefreshing,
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
      refresh,
    }),
    [workouts, isLoading, isLoadingMore, hasMore, loadMore, refresh]
  );

  const groupedResult = useMemo(
    () => ({
      sections: filteredSections,
      isLoading,
      isLoadingMore,
      hasMore,
      loadMore,
      refresh,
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
      refresh,
      searchQuery,
      workoutFilters,
      handleApplyFilters,
      handleClearFilters,
    ]
  );

  return (groupByMonth ? groupedResult : flatResult) as UseWorkoutHistoryResult;
}
