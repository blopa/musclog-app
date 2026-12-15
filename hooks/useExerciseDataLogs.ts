import type { TFunction } from 'i18next';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import Exercise, {
  type EquipmentType,
  type ExerciseSource,
  type MuscleGroup,
} from '@/database/models/Exercise';
import { ExerciseService } from '@/database/services/ExerciseService';
import { type DataLogFiltersFor, EMPTY_FILTERS } from '@/utils/dataLogFilters';

import { BATCH_SIZE } from './paginationConstants';
import {
  type DataLogDayGroup,
  type DataLogEntry,
  type DataLogPageRequest,
  usePaginatedDataLog,
} from './usePaginatedDataLog';
import { useTheme } from './useTheme';

export type ExerciseDataDisplayItem = {
  id: string;
  name: string;
  icon: string;
  iconColor: string;
  iconBgColor: string;
  muscleGroup: MuscleGroup | string;
  equipmentType: EquipmentType | string;
  source?: ExerciseSource;
};

export type ExerciseDataDayGroup = DataLogDayGroup<ExerciseDataDisplayItem>;

type IconColors = Record<string, { color: string; bg: string }>;
type ExerciseFilters = DataLogFiltersFor<'exercise'>;
type ExerciseDataContext = { t: TFunction; iconColors: IconColors };

function exerciseToDisplayItem(
  exercise: Exercise,
  t: TFunction,
  iconColors: IconColors
): ExerciseDataDisplayItem {
  const muscleGroup = exercise.muscleGroup ?? 'other';
  const colors = iconColors[muscleGroup] ?? iconColors.default;

  return {
    id: exercise.id,
    name: exercise.name || t('exercises.manageExerciseData.unknownExercise'),
    icon: 'fitness-center',
    iconColor: colors.color,
    iconBgColor: colors.bg,
    muscleGroup: exercise.muscleGroup,
    equipmentType: exercise.equipmentType,
    source: exercise.source,
  };
}

function toEntry(
  exercise: Exercise,
  { t, iconColors }: ExerciseDataContext
): Promise<DataLogEntry<ExerciseDataDisplayItem>> {
  return Promise.resolve({
    item: exerciseToDisplayItem(exercise, t, iconColors),
    dateTimestamp: exercise.createdAt,
  });
}

function fetchPage({ limit, offset, filters, search }: DataLogPageRequest<ExerciseFilters>) {
  return ExerciseService.getExercisesPaginatedFiltered(limit, offset, {
    muscleGroups: filters.muscleGroups.length > 0 ? filters.muscleGroups : undefined,
    equipmentTypes: filters.equipmentTypes.length > 0 ? filters.equipmentTypes : undefined,
    sources: filters.sources as readonly ExerciseSource[],
    searchTerm: search,
    order: 'newest',
  });
}

export interface UseExerciseDataLogsParams {
  visible?: boolean;
  batchSize?: number;
  searchQuery?: string;
  filters?: ExerciseFilters;
}

export interface UseExerciseDataLogsResult {
  dayGroups: ExerciseDataDayGroup[];
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  loadMore: () => Promise<void>;
  refresh: () => Promise<void>;
}

/** The exercise library, newest first. Name search (any language) and filters run in the query. */
export function useExerciseDataLogs({
  visible = true,
  batchSize = BATCH_SIZE,
  searchQuery = '',
  filters = EMPTY_FILTERS.exercise,
}: UseExerciseDataLogsParams = {}): UseExerciseDataLogsResult {
  const theme = useTheme();
  const { t } = useTranslation();
  const context = useMemo<ExerciseDataContext>(
    () => ({
      t,
      iconColors: {
        chest: { color: theme.colors.status.error, bg: theme.colors.status.error10 },
        back: { color: theme.colors.status.info, bg: theme.colors.status.info10 },
        shoulders: { color: theme.colors.status.purple, bg: theme.colors.status.purple10 },
        biceps: { color: theme.colors.status.pink, bg: theme.colors.rose.brand10 },
        triceps: { color: theme.colors.status.warning, bg: theme.colors.status.warning10 },
        quads: { color: theme.colors.accent.primary, bg: theme.colors.accent.primary10 },
        hamstrings: { color: theme.colors.accent.tertiary, bg: theme.colors.accent.primary10 },
        glutes: { color: theme.colors.status.purple, bg: theme.colors.status.purple10 },
        abs: { color: theme.colors.status.amber, bg: theme.colors.status.amber10 },
        full_body: { color: theme.colors.status.indigo, bg: theme.colors.status.indigo10 },
        cardio: { color: theme.colors.accent.tertiary, bg: theme.colors.status.info10 },
        default: { color: theme.colors.text.tertiary, bg: theme.colors.status.neutralWash },
      },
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
