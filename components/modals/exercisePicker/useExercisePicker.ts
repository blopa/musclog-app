import { Dumbbell, User } from 'lucide-react-native';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import type { SelectorOption } from '@/components/OptionsSelector';
import { describeExerciseRow } from '@/components/workout/describeExerciseRow';
import { useCreatableExercises } from '@/hooks/useCreatableExercises';
import { useExerciseRestrictions } from '@/hooks/useExerciseRestrictions';
import { useExercises } from '@/hooks/useExercises';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useTheme } from '@/hooks/useTheme';
import {
  getExerciseTypeTranslationKey,
  getMuscleGroupTranslationKey,
} from '@/utils/exerciseTranslation';

import {
  emptyGroups,
  exerciseTypeOf,
  MUSCLE_GROUP_FILTERS,
  MUSCLE_TAB_KEYS,
  type MuscleGroupFilter,
  normalizeMuscleGroup,
  type PickerExerciseType,
} from './exercisePickerModel';

export type ExercisePickerOption = SelectorOption<string> & {
  category: string;
  type: PickerExerciseType;
};

type UseExercisePickerOptions = {
  visible: boolean;
  listEnabled?: boolean;
};

export function useExercisePicker({ visible, listEnabled = visible }: UseExercisePickerOptions) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [searchQuery, setSearchQuery] = useKeyedState<string>(
    (previous) => (previous === undefined || !visible ? '' : previous.value),
    [visible]
  );

  const [activeMuscle, setActiveMuscle] = useKeyedState<MuscleGroupFilter>(
    (previous) => (previous === undefined || !visible ? 'all' : previous.value),
    [visible]
  );

  const list = useExercises({
    visible: listEnabled,
    enableReactivity: true,
    searchTerm: searchQuery.trim() || undefined,
    initialLimit: 20,
    batchSize: 20,
  });

  const creatable = useCreatableExercises(list.exercises, visible, searchQuery);

  const { active: restrictions } = useExerciseRestrictions();
  const restrictionKindById = useMemo(
    () => new Map(restrictions.map((restriction) => [restriction.exerciseId, restriction.kind])),
    [restrictions]
  );

  const grouped = useMemo(() => {
    const groups = emptyGroups<ExercisePickerOption>();
    creatable.exercises.forEach((exercise) => {
      const type = exerciseTypeOf(exercise.mechanicType ?? '', exercise.equipmentType ?? '');
      const isBodyweight = type === 'bodyweight';
      const option: ExercisePickerOption = {
        id: exercise.id,
        label: exercise.name ?? '',
        description: describeExerciseRow(
          // TODO: use i18n here
          `${t(getMuscleGroupTranslationKey(exercise.muscleGroup ?? ''))} • ${t(getExerciseTypeTranslationKey(type))}`,
          restrictionKindById.get(exercise.id),
          t
        ),
        icon: isBodyweight ? User : Dumbbell,
        iconBgColor: isBodyweight ? theme.colors.background.ink5 : theme.colors.accent.primary10,
        iconColor: isBodyweight ? theme.colors.text.secondary : theme.colors.accent.primary,
        imageUrl: exercise.imageUrl,
        category: exercise.muscleGroup ?? '',
        type,
      };

      const group = normalizeMuscleGroup(exercise.muscleGroup ?? '');
      if (group) {
        groups[group].push(option);
      }

      groups.all.push(option);
    });

    return groups;
  }, [creatable.exercises, restrictionKindById, theme, t]);

  const muscleTabs = useMemo(
    () =>
      MUSCLE_GROUP_FILTERS.map((id) => ({
        id,
        label: t(MUSCLE_TAB_KEYS[id]),
      })),
    [t]
  );
  const activeLabel = muscleTabs.find((tab) => tab.id === activeMuscle)?.label ?? activeMuscle;

  return {
    searchQuery,
    setSearchQuery,
    activeMuscle,
    setActiveMuscle,
    muscleTabs,
    grouped,
    options: grouped[activeMuscle],
    exercises: creatable.exercises,
    placeholderText:
      activeMuscle === 'all'
        ? t('workouts.addExercise.searchPlaceholderAll')
        : t('workouts.addExercise.searchPlaceholder', { muscle: activeLabel }),
    emptyMessage: searchQuery
      ? t('workouts.addExercise.noExercisesFound', { query: searchQuery })
      : t('workouts.addExercise.noExercisesAvailable', { muscle: activeLabel }),
    isLoading: list.isLoading,
    isLoadingMore: list.isLoadingMore,
    hasMore: list.hasMore,
    loadMore: list.loadMore,
    newName: creatable.newName,
    setNewName: creatable.setNewName,
    setCreated: creatable.setCreated,
  };
}

export type ExercisePicker = ReturnType<typeof useExercisePicker>;
