import type { TFunction } from 'i18next';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import WorkoutLog from '@/database/models/WorkoutLog';
import { WorkoutService } from '@/database/services/WorkoutService';
import { type DataLogFiltersFor, EMPTY_FILTERS, resolveDateRange } from '@/utils/dataLogFilters';

import { BATCH_SIZE } from './paginationConstants';
import {
  type DataLogDayGroup,
  type DataLogEntry,
  type DataLogPageRequest,
  usePaginatedDataLog,
} from './usePaginatedDataLog';
import { useTheme } from './useTheme';

export type WorkoutLogDataDisplayItem = {
  id: string;
  name: string;
  icon: string;
  iconColor: string;
  iconBgColor: string;
  isCompleted: boolean;
  totalVolume?: number;
};

export type WorkoutLogDataDayGroup = DataLogDayGroup<WorkoutLogDataDisplayItem>;

type IconColors = { color: string; bg: string };
type WorkoutLogFilters = DataLogFiltersFor<'workoutLog'>;
type WorkoutLogDataContext = { t: TFunction; iconColors: IconColors };

function workoutLogToDisplayItem(
  log: WorkoutLog,
  t: TFunction,
  iconColors: IconColors
): WorkoutLogDataDisplayItem {
  return {
    id: log.id,
    name: log.workoutName || t('workoutLog.manageWorkoutLogData.unknownWorkout'),
    icon: 'fitness-center',
    iconColor: iconColors.color,
    iconBgColor: iconColors.bg,
    isCompleted: !!log.completedAt,
    totalVolume: log.totalVolume,
  };
}

function toEntry(
  log: WorkoutLog,
  { t, iconColors }: WorkoutLogDataContext
): Promise<DataLogEntry<WorkoutLogDataDisplayItem>> {
  return Promise.resolve({
    item: workoutLogToDisplayItem(log, t, iconColors),
    dateTimestamp: log.startedAt,
  });
}

function fetchPage({ limit, offset, filters, search }: DataLogPageRequest<WorkoutLogFilters>) {
  const range = resolveDateRange(filters.range);

  return WorkoutService.getWorkoutHistory(
    range ? { startDate: range.startDate, endDate: range.endDate } : undefined,
    limit,
    offset,
    { types: filters.types, searchTerm: search }
  );
}

export interface UseWorkoutLogDataLogsParams {
  visible?: boolean;
  batchSize?: number;
  searchQuery?: string;
  filters?: WorkoutLogFilters;
}

export interface UseWorkoutLogDataLogsResult {
  dayGroups: WorkoutLogDataDayGroup[];
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  loadMore: () => Promise<void>;
  refresh: () => Promise<void>;
}

/** Completed workouts, newest first. Name search, type and date range run in the query. */
export function useWorkoutLogDataLogs({
  visible = true,
  batchSize = BATCH_SIZE,
  searchQuery = '',
  filters = EMPTY_FILTERS.workoutLog,
}: UseWorkoutLogDataLogsParams = {}): UseWorkoutLogDataLogsResult {
  const theme = useTheme();
  const { t } = useTranslation();
  const context = useMemo<WorkoutLogDataContext>(
    () => ({
      t,
      iconColors: { color: theme.colors.accent.primary, bg: theme.colors.accent.primary10 },
    }),
    [theme, t]
  );

  return usePaginatedDataLog({
    visible,
    batchSize,
    filters,
    searchQuery,
    searchMode: 'query',
    context,
    fetchPage,
    toEntry,
  });
}
