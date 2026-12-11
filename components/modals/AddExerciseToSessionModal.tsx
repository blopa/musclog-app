import { Dumbbell, PlusCircle, Search, User } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, View } from 'react-native';

import { SelectedExerciseCard } from '@/components/cards/SelectedExerciseCard';
import { FilterTabs } from '@/components/FilterTabs';
import { OptionsSelector, SelectorOption } from '@/components/OptionsSelector';
import { Button } from '@/components/theme/Button';
import { StepperInlineInput } from '@/components/theme/StepperInlineInput';
import { TextInput } from '@/components/theme/TextInput';
import { CreateExerciseButton } from '@/components/workout/CreateExerciseButton';
import { describeExerciseRow } from '@/components/workout/describeExerciseRow';
import { useSnackbar } from '@/context/SnackbarContext';
import { database } from '@/database';
import WorkoutLog from '@/database/models/WorkoutLog';
import { WorkoutTemplateService } from '@/database/services/WorkoutTemplateService';
import { useCreatableExercises } from '@/hooks/useCreatableExercises';
import { useExerciseRestrictions } from '@/hooks/useExerciseRestrictions';
import { useExercises } from '@/hooks/useExercises';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useTheme } from '@/hooks/useTheme';
import {
  getExerciseTypeTranslationKey,
  getMuscleGroupTranslationKey,
} from '@/utils/exerciseTranslation';
import { handleError } from '@/utils/handleError';

import CreateExerciseModal from './CreateExerciseModal';
import { FullScreenModal } from './FullScreenModal';

type MuscleGroupFilter = 'all' | 'chest' | 'back' | 'legs' | 'arms';

function normalizeMuscleGroup(muscleGroup: string): MuscleGroupFilter | null {
  const normalized = muscleGroup.toLowerCase();
  if (normalized.includes('chest')) {
    return 'chest';
  }

  if (normalized.includes('back') || normalized.includes('lat')) {
    return 'back';
  }

  if (
    normalized.includes('leg') ||
    normalized.includes('quad') ||
    normalized.includes('hamstring') ||
    normalized.includes('calf') ||
    normalized.includes('glute')
  ) {
    return 'legs';
  }

  if (
    normalized.includes('arm') ||
    normalized.includes('bicep') ||
    normalized.includes('tricep') ||
    normalized.includes('shoulder') ||
    normalized.includes('deltoid')
  ) {
    return 'arms';
  }

  return null;
}

type AddExerciseToSessionModalProps = {
  visible: boolean;
  onClose: () => void;
  onShow?: () => void;
  workoutLogId: string;
  onAdded?: () => void;
};

export function AddExerciseToSessionModal({
  visible,
  onClose,
  onShow,
  workoutLogId,
  onAdded,
}: AddExerciseToSessionModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const [activeMuscle, setActiveMuscle] = useState<MuscleGroupFilter>('all');
  const [searchQuery, setSearchQuery] = useKeyedState<string>(
    (previous) => (previous === undefined || visible ? '' : previous.value),
    [visible]
  );
  const [selectedExerciseId, setSelectedExerciseId] = useKeyedState<string | null>(
    (previous) => (previous === undefined || visible ? null : previous.value),
    [visible]
  );
  const [numberOfSets, setNumberOfSets] = useKeyedState<number>(
    (previous) => (previous === undefined || visible ? 3 : previous.value),
    [visible]
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    exercises: listedExercises,
    isLoading,
    isLoadingMore,
    hasMore,
    loadMore,
  } = useExercises({
    visible,
    enableReactivity: true,
    searchTerm: searchQuery.trim() || undefined,
    initialLimit: 20,
    batchSize: 20,
  });

  const {
    exercises: allExercises,
    newName,
    setNewName,
    setCreated,
  } = useCreatableExercises(listedExercises, visible, searchQuery);

  const { active: restrictions } = useExerciseRestrictions();
  const restrictionKindById = useMemo(
    () => new Map(restrictions.map((restriction) => [restriction.exerciseId, restriction.kind])),
    [restrictions]
  );

  const exerciseOptions = useMemo(() => {
    const grouped: Record<MuscleGroupFilter, SelectorOption<string>[]> = {
      all: [],
      chest: [],
      back: [],
      legs: [],
      arms: [],
    };
    allExercises.forEach((exercise) => {
      const group = normalizeMuscleGroup(exercise.muscleGroup ?? '');
      const equipment = (exercise.equipmentType ?? '').toLowerCase();
      const mechanic = (exercise.mechanicType ?? '').toLowerCase();
      let exerciseType = 'isolation';
      if (equipment.includes('bodyweight') || equipment.includes('body weight')) {
        exerciseType = 'bodyweight';
      } else if (mechanic.includes('compound')) {
        exerciseType = 'compound';
      } else if (equipment.includes('machine')) {
        exerciseType = 'machine';
      }

      const muscleGroupI18nKey = getMuscleGroupTranslationKey(exercise.muscleGroup ?? '');
      const exerciseTypeI18nKey = getExerciseTypeTranslationKey(exerciseType);

      const option: SelectorOption<string> = {
        id: exercise.id,
        label: exercise.name ?? '',
        description: describeExerciseRow(
          `${t(muscleGroupI18nKey)} • ${t(exerciseTypeI18nKey)}`,
          restrictionKindById.get(exercise.id),
          t
        ),
        icon: exerciseType === 'bodyweight' ? User : Dumbbell,
        iconBgColor:
          exerciseType === 'bodyweight'
            ? theme.colors.background.ink5
            : theme.colors.accent.primary10,
        iconColor:
          exerciseType === 'bodyweight' ? theme.colors.text.secondary : theme.colors.accent.primary,
        imageUrl: exercise.imageUrl,
      };

      if (group) {
        grouped[group].push(option);
      }

      grouped.all.push(option);
    });

    return grouped;
  }, [allExercises, restrictionKindById, theme, t]);

  const filteredExercises = useMemo(
    () => exerciseOptions[activeMuscle],
    [exerciseOptions, activeMuscle]
  );

  const selectedExercise = useMemo(
    () => allExercises.find((ex) => ex.id === selectedExerciseId) ?? null,
    [allExercises, selectedExerciseId]
  );

  const handleAddToWorkout = useCallback(async () => {
    if (!selectedExerciseId || !workoutLogId) {
      return;
    }

    try {
      setIsSubmitting(true);
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      let suggestedWeightKg: number | undefined;
      let suggestedReps: number | undefined;
      try {
        const suggested =
          await WorkoutTemplateService.getSuggestedWeightAndRepsForExercise(selectedExerciseId);
        suggestedWeightKg = suggested.weightKg;
        suggestedReps = suggested.reps;
      } catch {}

      const log = await database.get<WorkoutLog>('workout_logs').find(workoutLogId);
      await log.addAdHocExerciseSets(selectedExerciseId, numberOfSets, {
        suggestedWeightKg,
        suggestedReps,
      });

      onAdded?.();
      onClose();
    } catch (err) {
      handleError(err, 'AddExerciseToSessionModal.handleSubmit', {
        snackbarMessage: err instanceof Error ? err.message : t('common.error'),
      });
    } finally {
      setIsSubmitting(false);
    }
  }, [selectedExerciseId, workoutLogId, numberOfSets, onAdded, onClose, t]);

  const muscleTabs = useMemo(
    () => [
      { id: 'all', label: t('workouts.addExercise.muscleGroups.all') },
      { id: 'chest', label: t('workouts.addExercise.muscleGroups.chest') },
      { id: 'back', label: t('workouts.addExercise.muscleGroups.back') },
      { id: 'legs', label: t('workouts.addExercise.muscleGroups.legs') },
      { id: 'arms', label: t('workouts.addExercise.muscleGroups.arms') },
    ],
    [t]
  );

  const renderExerciseList = () => {
    if (isLoading && filteredExercises.length === 0) {
      return (
        <View className="items-center justify-center py-12">
          <ActivityIndicator size="large" color={theme.colors.accent.primary} />
        </View>
      );
    }

    if (filteredExercises.length > 0) {
      return (
        <>
          <OptionsSelector
            title=""
            options={filteredExercises}
            selectedId={selectedExerciseId ?? undefined}
            onSelect={(id) => setSelectedExerciseId(id as string)}
          />
          {hasMore ? (
            <View className="py-4">
              <Button
                label={isLoadingMore ? t('common.loading') : t('common.loadMore')}
                variant="outline"
                size="md"
                width="full"
                onPress={loadMore}
                disabled={isLoadingMore}
                loading={isLoadingMore}
              />
            </View>
          ) : null}
        </>
      );
    }

    return (
      <View className="items-center justify-center py-12">
        <Text
          style={{
            fontSize: theme.typography.fontSize.base,
            color: theme.colors.text.secondary,
            textAlign: 'center',
          }}
        >
          {searchQuery
            ? t('workouts.addExercise.noExercisesFound', { query: searchQuery })
            : t('workouts.addExercise.noExercisesAvailable', {
                muscle: muscleTabs.find((tab) => tab.id === activeMuscle)?.label ?? activeMuscle,
              })}
        </Text>
      </View>
    );
  };

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      onShow={onShow}
      title={t('freeTraining.addExercise.title')}
      scrollable={true}
      footer={
        <Button
          label={t('freeTraining.addExercise.addToWorkout')}
          variant="gradientCta"
          size="md"
          width="full"
          icon={PlusCircle}
          onPress={handleAddToWorkout}
          disabled={!selectedExerciseId || isLoading || isSubmitting}
          loading={isLoading || isSubmitting}
        />
      }
    >
      <View className="flex-1 px-4 py-6">
        {selectedExercise ? (
          <View className="mb-6">
            <SelectedExerciseCard
              exerciseName={selectedExercise.name ?? ''}
              exerciseCategory={selectedExercise.muscleGroup ?? undefined}
              exerciseType={selectedExercise.equipmentType ?? undefined}
              onChange={() => setSelectedExerciseId(null)}
            />
            <View className="mt-4">
              <StepperInlineInput
                label={t('freeTraining.addExercise.numberOfSets')}
                value={numberOfSets}
                maxFractionDigits={0}
                onIncrement={() => setNumberOfSets((prev) => Math.min(prev + 1, 99))}
                onDecrement={() => setNumberOfSets((prev) => Math.max(1, prev - 1))}
                onChangeValue={(num) => setNumberOfSets(Math.max(1, Math.min(99, Math.round(num))))}
              />
            </View>
          </View>
        ) : (
          <>
            <View className="mb-4">
              <FilterTabs
                tabs={muscleTabs}
                activeTab={activeMuscle}
                onTabChange={(id) => setActiveMuscle(id as MuscleGroupFilter)}
                showContainer={false}
                withCheckmark={true}
                scrollViewContentContainerStyle={{ paddingHorizontal: theme.spacing.padding.zero }}
              />
            </View>
            <View className="mb-6">
              <TextInput
                label=""
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder={t('workouts.addExercise.searchPlaceholderAll')}
                icon={<Search size={theme.iconSize.lg} color={theme.colors.text.tertiary} />}
              />
            </View>
            <View className="mb-8 gap-3">
              {renderExerciseList()}
              <CreateExerciseButton
                query={searchQuery}
                exercises={allExercises}
                onPress={setNewName}
              />
            </View>
          </>
        )}
      </View>

      {newName === null ? null : (
        <CreateExerciseModal
          visible
          initialName={newName}
          onClose={() => setNewName(null)}
          onCreated={(exercise) => {
            setCreated(exercise);
            setSelectedExerciseId(exercise.id);
          }}
        />
      )}
    </FullScreenModal>
  );
}
