import { Dumbbell, User } from 'lucide-react-native';
import type { SelectorOption } from 'platework/src/components/OptionsMultiSelector/utils';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { describeExerciseRow } from '@/components/workout/describeExerciseRow';
import { useCreatableExercises } from '@/hooks/useCreatableExercises';
import { useExerciseRestrictions } from '@/hooks/useExerciseRestrictions';
import { useExercises } from '@/hooks/useExercises';
import { useTheme } from '@/hooks/useTheme';
import {
  getExerciseTypeTranslationKey,
  getMuscleGroupTranslationKey,
} from '@/utils/exerciseTranslation';

import {
  exerciseTypeOf,
  isMuscleTab,
  PICKER_MUSCLE_GROUPS,
  PICKER_TAB_KEYS,
  PICKER_TABS,
  type PickerExerciseType,
  type PickerTab,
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

  const [activeTab, setActiveTab] = useKeyedState<PickerTab>(
    (previous) => (previous === undefined || !visible ? 'all' : previous.value),
    [visible]
  );

  const searchTerm = searchQuery.trim() || undefined;
  const showingFrequent = activeTab === 'frequent' && searchTerm === undefined;
  const list = useExercises({
    visible: listEnabled,
    enableReactivity: true,
    mode: showingFrequent ? 'frequent' : 'list',
    searchTerm,
    muscleGroups: isMuscleTab(activeTab) ? PICKER_MUSCLE_GROUPS[activeTab] : undefined,
    initialLimit: 20,
    batchSize: 20,
  });

  const creatable = useCreatableExercises(list.exercises, visible, searchQuery);

  const { active: restrictions } = useExerciseRestrictions();
  const restrictionKindById = useMemo(
    () => new Map(restrictions.map((restriction) => [restriction.exerciseId, restriction.kind])),
    [restrictions]
  );

  const options = useMemo(
    () =>
      creatable.exercises.map((exercise): ExercisePickerOption => {
        const type = exerciseTypeOf(exercise.mechanicType ?? '', exercise.equipmentType ?? '');
        const isBodyweight = type === 'bodyweight';
        return {
          id: exercise.id,
          label: exercise.name ?? '',
          description: describeExerciseRow(
            t('common.joinBullet', {
              first: t(getMuscleGroupTranslationKey(exercise.muscleGroup ?? '')),
              second: t(getExerciseTypeTranslationKey(type)),
            }),
            restrictionKindById.get(exercise.id),
            t
          ),
          icon: isBodyweight ? User : Dumbbell,
          iconBgColor: isBodyweight ? theme.colors.background.tint : theme.colors.tint.primary10,
          iconColor: isBodyweight ? theme.colors.text.secondary : theme.colors.accent.primary,
          imageUrl: exercise.imageUrl,
          category: exercise.muscleGroup ?? '',
          type,
        };
      }),
    [creatable.exercises, restrictionKindById, theme, t]
  );

  const tabs = useMemo(
    () =>
      PICKER_TABS.map((id) => ({
        id,
        label: t(PICKER_TAB_KEYS[id]),
      })),
    [t]
  );
  const activeLabel = tabs.find((tab) => tab.id === activeTab)?.label ?? activeTab;
  const searchesEverything = !isMuscleTab(activeTab);

  let emptyMessage = t('workouts.addExercise.noExercisesAvailable', { muscle: activeLabel });
  if (searchQuery) {
    emptyMessage = t('workouts.addExercise.noExercisesFound', { query: searchQuery });
  } else if (showingFrequent) {
    emptyMessage = t('workouts.addExercise.noFrequentExercises');
  }

  return {
    searchQuery,
    setSearchQuery,
    activeTab,
    setActiveTab,
    tabs,
    options,
    exercises: creatable.exercises,
    placeholderText: searchesEverything
      ? t('workouts.addExercise.searchPlaceholderAll')
      : t('workouts.addExercise.searchPlaceholder', { muscle: activeLabel }),
    emptyMessage,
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
