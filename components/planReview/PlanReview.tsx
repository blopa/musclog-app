import { ChevronRight, Dumbbell } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { EditTemplateExerciseModal } from '@/components/modals/EditTemplateExerciseModal';
import { PlanReviewAddModal } from '@/components/planReview/PlanReviewAddModal';
import { SkinBox } from '@/components/skin/SkinBox';
import { Button } from '@/components/theme/Button';
import { ChevronIndicator } from '@/components/theme/ChevronIndicator';
import { ListAddButton } from '@/components/theme/ListAddButton';
import { database } from '@/database/database-instance';
import type Exercise from '@/database/models/Exercise';
import { useExerciseUserSettings } from '@/hooks/useExerciseUserSettings';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { handleError } from '@/utils/handleError';
import {
  countReviewExercises,
  repRangeOf,
  type ReviewAddTarget,
  type ReviewExercise,
  type ReviewPatch,
  type ReviewPosition,
  type ReviewWorkout,
  swapPatch,
} from '@/utils/planReview/model';
import { kgToDisplay } from '@/utils/unitConversion';
import { getWeightUnit } from '@/utils/units';
import { isBodyweightExercise } from '@/utils/workout';

type PlanReviewProps = {
  workouts: ReviewWorkout[];
  onEdit: (position: ReviewPosition, patch: ReviewPatch | null, replacement?: Exercise) => void;
  onAdd: (target: ReviewAddTarget, exercise: Exercise) => void;
  allowAddWorkout?: boolean;
  readOnly?: boolean;
};

export function PlanReview({
  workouts,
  onEdit,
  onAdd,
  allowAddWorkout = true,
  readOnly = false,
}: PlanReviewProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { formatInteger, formatDecimal } = useFormatAppNumber();
  const { unitsFor } = useExerciseUserSettings();
  const [position, setPosition] = useState<ReviewPosition | null>(null);
  const [addTarget, setAddTarget] = useState<{ workout: number } | 'new' | null>(null);
  const editing = position ? workouts[position.workout]?.exercises[position.exercise] : undefined;
  const exerciseCount = countReviewExercises(workouts);

  const countOptions = (count: number) => ({ count, formattedCount: formatInteger(count) });

  const figures = (exercise: ReviewExercise) => {
    const { sets } = exercise;
    if (sets.length === 0) {
      return t('workouts.planReview.setCount', countOptions(0));
    }

    const { minReps } = repRangeOf(exercise);
    const reps = sets.map((set) => set.reps);
    const low = minReps ?? Math.min(...reps);
    const high = Math.max(...reps);
    const count = formatInteger(sets.length);
    const figure =
      low === high
        ? t('workouts.externalPlan.review.setsReps', { sets: count, reps: formatInteger(high) })
        : t('workouts.externalPlan.review.setsRepsRange', {
            sets: count,
            min: formatInteger(low),
            max: formatInteger(high),
          });
    const weight = Math.max(0, ...sets.map((set) => set.weight));
    if (weight === 0 || exercise.isBodyweight) {
      return figure;
    }

    const units = unitsFor(exercise.exerciseId);

    return t('common.joinDot', {
      first: figure,
      second: `${formatDecimal(kgToDisplay(weight, units), 1)} ${getWeightUnit(units)}`,
    });
  };

  const swap = async (at: ReviewPosition, current: ReviewExercise, exerciseId: string) => {
    try {
      const exercise = await database.get<Exercise>('exercises').find(exerciseId);
      onEdit(
        at,
        swapPatch(current, {
          exerciseId,
          name: exercise.name ?? '',
          isBodyweight: isBodyweightExercise(exercise.equipmentType),
        }),
        exercise
      );
    } catch (error) {
      handleError(error, 'PlanReview.swap', {
        snackbarMessage: t('createWorkout.addExerciseError'),
      });
    }
  };

  let modal = null;
  if (addTarget !== null) {
    modal = (
      <PlanReviewAddModal
        workoutIndex={addTarget === 'new' ? null : addTarget.workout}
        defaultName={t('workouts.plans.defaultDayName', { day: workouts.length + 1 })}
        onAdd={onAdd}
        onClose={() => setAddTarget(null)}
      />
    );
  } else if (position && editing) {
    modal = (
      <EditTemplateExerciseModal
        visible
        exerciseName={editing.name}
        metadata={editing}
        units={unitsFor(editing.exerciseId)}
        onChangeSets={(sets) => onEdit(position, { sets })}
        onChangeProgression={(progression) => onEdit(position, { progression })}
        onSwap={(exerciseId) => void swap(position, editing, exerciseId)}
        onRemove={() => {
          onEdit(position, null);
          setPosition(null);
        }}
        onClose={() => setPosition(null)}
      />
    );
  }

  return (
    <View className="gap-4">
      {workouts.length === 0 ? (
        <SkinBox
          className="items-center gap-3 rounded-card p-6"
          style={{ backgroundColor: theme.colors.background.card }}
        >
          <View
            className="h-16 w-16 items-center justify-center rounded-full"
            style={{ backgroundColor: theme.colors.accent.primary10 }}
          >
            <Dumbbell size={theme.iconSize.xl} color={theme.colors.accent.primary} />
          </View>
          <Text className="text-center text-lg font-bold text-text-primary">
            {t('workouts.planReview.emptyTitle')}
          </Text>
          {!readOnly && allowAddWorkout ? (
            <>
              <Text className="text-center text-sm text-text-secondary">
                {t('workouts.planReview.emptyHint')}
              </Text>
              <Button
                label={t('workouts.planReview.addWorkout')}
                variant="accent"
                width="full"
                onPress={() => setAddTarget('new')}
              />
            </>
          ) : null}
        </SkinBox>
      ) : null}
      {workouts.length > 0 ? (
        <Text className="text-sm font-semibold text-text-secondary">
          {t('common.joinDot', {
            first: t('workouts.planReview.workoutCount', countOptions(workouts.length)),
            second: t('workouts.planReview.exerciseCount', countOptions(exerciseCount)),
          })}
        </Text>
      ) : null}
      {readOnly || exerciseCount === 0 ? null : (
        <Text className="text-xs text-text-tertiary">{t('workouts.planReview.tapHint')}</Text>
      )}
      {workouts.map((workout, workoutIndex) => (
        <SkinBox
          key={`${workout.name}-${workoutIndex}`}
          className="rounded-card p-4"
          style={{ backgroundColor: theme.colors.background.card }}
        >
          <View className="mb-3 flex-row items-center gap-3">
            <View
              className="h-10 w-10 items-center justify-center rounded-full"
              style={{ backgroundColor: theme.colors.accent.primary10 }}
            >
              <Dumbbell size={theme.iconSize.sm} color={theme.colors.accent.primary} />
            </View>
            <View className="min-w-0 flex-1 gap-1">
              <Text className="text-base font-semibold text-text-primary">
                {workout.name || t('workouts.plans.defaultDayName', { day: workoutIndex + 1 })}
              </Text>
              <Text className="text-xs text-text-secondary">
                {t('common.joinDot', {
                  first: t(
                    'workouts.planReview.exerciseCount',
                    countOptions(workout.exercises.length)
                  ),
                  second: t(
                    'workouts.planReview.setCount',
                    countOptions(
                      workout.exercises.reduce((total, exercise) => total + exercise.sets.length, 0)
                    )
                  ),
                })}
              </Text>
            </View>
          </View>
          {workout.exercises.length === 0 && !readOnly ? (
            <Text className="mb-3 text-sm text-text-secondary">
              {t('workouts.planReview.emptyWorkoutHint')}
            </Text>
          ) : null}
          {workout.exercises.map((exercise, exerciseIndex) => (
            <Pressable
              key={`${exercise.exerciseId}-${exerciseIndex}`}
              accessibilityRole="button"
              className="min-h-12 flex-row items-center gap-3 border-t border-border-default py-3 active:opacity-70"
              disabled={readOnly}
              onPress={() => setPosition({ workout: workoutIndex, exercise: exerciseIndex })}
            >
              <View className="min-w-0 flex-1 flex-row flex-wrap items-center justify-between gap-x-3">
                <Text className="min-w-0 grow basis-[160px] text-sm text-text-primary">
                  {exercise.name}
                </Text>
                <Text className="shrink-0 text-sm tabular-nums text-text-secondary">
                  {figures(exercise)}
                </Text>
              </View>
              {readOnly ? null : (
                <ChevronIndicator
                  icon={ChevronRight}
                  size={theme.iconSize.sm}
                  color={theme.colors.text.tertiary}
                />
              )}
            </Pressable>
          ))}
          {!readOnly ? (
            <View className="mt-3">
              <ListAddButton
                label={t('workouts.planReview.addExercise')}
                onPress={() => setAddTarget({ workout: workoutIndex })}
              />
            </View>
          ) : null}
        </SkinBox>
      ))}

      {!readOnly && allowAddWorkout && workouts.length > 0 ? (
        <ListAddButton
          label={t('workouts.planReview.addWorkout')}
          onPress={() => setAddTarget('new')}
        />
      ) : null}

      {modal}
    </View>
  );
}
