import type { TFunction } from 'i18next';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import WorkoutLog from '@/database/models/WorkoutLog';
import { WorkoutService } from '@/database/services/WorkoutService';
import { localDayStartFromUtcMs } from '@/utils/calendarDate';
import {
  type DataLogFilterState,
  EMPTY_FILTERS,
  selectedDateRange,
  workoutHistoryListFilters,
} from '@/utils/dataLogFilters';

import { BATCH_SIZE } from './paginationConstants';
import {
  type DataLogDayGroup,
  type DataLogPageRequest,
  usePaginatedDataLog,
  type UsePaginatedDataLogResult,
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
type WorkoutLogDataContext = { t: TFunction; iconColors: IconColors };

function present(
  log: WorkoutLog,
  { t, iconColors }: WorkoutLogDataContext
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

function read(log: WorkoutLog) {
  return { source: log, dateTimestamp: localDayStartFromUtcMs(log.startedAt) };
}

function fetchPage({ limit, offset, query, search }: DataLogPageRequest<DataLogFilterState>) {
  const range = selectedDateRange(query);

  return WorkoutService.getWorkoutHistory(
    range && { startDate: range.startDate, endDate: range.endDate },
    limit,
    offset,
    { ...workoutHistoryListFilters(query), searchTerm: search }
  );
}

export interface UseWorkoutLogDataLogsParams {
  visible?: boolean;
  batchSize?: number;
  searchQuery?: string;
  filters?: DataLogFilterState;
}

export type UseWorkoutLogDataLogsResult = UsePaginatedDataLogResult<WorkoutLogDataDisplayItem>;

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
    query: filters,
    searchQuery,
    searchMode: 'query',
    context,
    fetchPage,
    read,
    present,
  });
}
