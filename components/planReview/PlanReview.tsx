import { ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { EditTemplateExerciseModal } from '@/components/modals/EditTemplateExerciseModal';
import { SkinBox } from '@/components/skin/SkinBox';
import { ChevronIndicator } from '@/components/theme/ChevronIndicator';
import { database } from '@/database/database-instance';
import type Exercise from '@/database/models/Exercise';
import { useExerciseUserSettings } from '@/hooks/useExerciseUserSettings';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { handleError } from '@/utils/handleError';
import {
  countReviewExercises,
  repRangeOf,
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
  /** A `null` patch removes the exercise. `replacement` is set when the patch swaps the exercise. */
  onEdit: (position: ReviewPosition, patch: ReviewPatch | null, replacement?: Exercise) => void;
  readOnly?: boolean;
};

export function PlanReview({ workouts, onEdit, readOnly = false }: PlanReviewProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { formatInteger, formatDecimal } = useFormatAppNumber();
  const { unitsFor } = useExerciseUserSettings();
  const [position, setPosition] = useState<ReviewPosition | null>(null);
  const editing = position ? workouts[position.workout]?.exercises[position.exercise] : undefined;

  const figures = (exercise: ReviewExercise) => {
    const { sets } = exercise;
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

  return (
    <View className="gap-4">
      {readOnly || countReviewExercises(workouts) === 0 ? null : (
        <Text className="text-xs text-text-tertiary">{t('workouts.planReview.tapHint')}</Text>
      )}
      {workouts.map((workout, workoutIndex) => (
        <SkinBox
          key={`${workout.name}-${workoutIndex}`}
          className="rounded-card p-3"
          style={{ backgroundColor: theme.colors.background.card }}
        >
          <Text className="mb-2 text-base font-semibold text-text-primary">
            {workout.name || t('workouts.plans.defaultDayName', { day: workoutIndex + 1 })}
          </Text>
          {workout.exercises.map((exercise, exerciseIndex) => (
            <Pressable
              key={`${exercise.exerciseId}-${exerciseIndex}`}
              accessibilityRole="button"
              className="min-h-12 flex-row items-center gap-3 border-t border-border-default py-3 active:opacity-70"
              disabled={readOnly}
              onPress={() => setPosition({ workout: workoutIndex, exercise: exerciseIndex })}
            >
              <View className="min-w-0 flex-1 flex-row flex-wrap items-baseline justify-between gap-x-3">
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
        </SkinBox>
      ))}

      {position && editing ? (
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
      ) : null}
    </View>
  );
}
