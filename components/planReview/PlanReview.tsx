import { ChevronRight, Dumbbell } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { EditTemplateExerciseModal } from '@/components/modals/EditTemplateExerciseModal';
import { PlanReviewAddModal } from '@/components/planReview/PlanReviewAddModal';
import { PlatedBandCard } from '@/components/skin/PlatedBandCard';
import { SkinBox } from '@/components/skin/SkinBox';
import { Sticker } from '@/components/skin/Sticker';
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
  addReviewExercise,
  countReviewExercises,
  editReviewExercise,
  removeReviewExercise,
  type ReviewEdit,
  type ReviewExercise,
  type ReviewPosition,
  type ReviewWorkout,
  swapReviewExercise,
} from '@/utils/planReview/model';
import { isPlated, listCardTone } from '@/utils/skin';
import { getWeightUnit } from '@/utils/units';
import { formatWeightRange, summarizeExerciseSets } from '@/utils/workout';

type PlanReviewProps = {
  workouts: ReviewWorkout[];
  onChange: (edit: ReviewEdit) => void;
  allowAddWorkout?: boolean;
  readOnly?: boolean;
};

export function PlanReview({
  workouts,
  onChange,
  allowAddWorkout = true,
  readOnly = false,
}: PlanReviewProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const plated = isPlated(theme.skin);
  const { formatInteger, formatDecimal } = useFormatAppNumber();
  const { unitsFor } = useExerciseUserSettings();
  const [position, setPosition] = useState<ReviewPosition | null>(null);
  const [addTarget, setAddTarget] = useState<{ workout: number } | 'new' | null>(null);
  const editing = position ? workouts[position.workout]?.exercises[position.exercise] : undefined;
  const exerciseCount = countReviewExercises(workouts);

  const countOptions = (count: number) => ({ count, formattedCount: formatInteger(count) });

  const figures = (exercise: ReviewExercise) => {
    const summary = summarizeExerciseSets(exercise.sets, exercise.notes);
    if (summary.setCount === 0) {
      return t('workouts.planReview.setCount', countOptions(0));
    }

    const count = formatInteger(summary.setCount);
    const figure =
      summary.minReps === summary.maxReps
        ? t('workouts.externalPlan.review.setsReps', {
            sets: count,
            reps: formatInteger(summary.maxReps),
          })
        : t('workouts.externalPlan.review.setsRepsRange', {
            sets: count,
            min: formatInteger(summary.minReps),
            max: formatInteger(summary.maxReps),
          });
    if (summary.maxWeightKg === 0 || exercise.isBodyweight) {
      return figure;
    }

    const units = unitsFor(exercise.exerciseId);
    const weightText = formatWeightRange(
      summary.minWeightKg,
      summary.maxWeightKg,
      units,
      undefined,
      formatDecimal
    );

    return t('common.joinDot', {
      first: figure,
      second: `${weightText} ${getWeightUnit(units)}`,
    });
  };

  const swap = async (at: ReviewPosition, exerciseId: string) => {
    try {
      const exercise = await database.get<Exercise>('exercises').find(exerciseId);
      onChange(swapReviewExercise(at, exercise));
    } catch (error) {
      handleError(error, 'PlanReview.swap', {
        snackbarMessage: t('createWorkout.addExerciseError'),
      });
    }
  };

  const workoutTitle = (workout: ReviewWorkout, workoutIndex: number) =>
    workout.name || t('workouts.plans.defaultDayName', { day: workoutIndex + 1 });

  const workoutSummary = (workout: ReviewWorkout) =>
    t('common.joinDot', {
      first: t('workouts.planReview.exerciseCount', countOptions(workout.exercises.length)),
      second: t(
        'workouts.planReview.setCount',
        countOptions(workout.exercises.reduce((total, exercise) => total + exercise.sets.length, 0))
      ),
    });

  const emptyHint = (workout: ReviewWorkout) =>
    workout.exercises.length === 0 && !readOnly ? (
      <Text className={`text-sm text-text-secondary ${plated ? 'p-4' : 'mb-3'}`}>
        {t('workouts.planReview.emptyWorkoutHint')}
      </Text>
    ) : null;

  const exerciseRows = (workout: ReviewWorkout, workoutIndex: number) =>
    workout.exercises.map((exercise, exerciseIndex) => (
      <Pressable
        key={exercise.id}
        accessibilityRole="button"
        className={`min-h-12 flex-row items-center gap-3 py-3 active:opacity-70 ${plated ? 'px-4' : 'border-t border-border-default'}`}
        disabled={readOnly}
        onPress={() => setPosition({ workout: workoutIndex, exercise: exerciseIndex })}
      >
        <View className="min-w-0 flex-1 flex-row flex-wrap items-center justify-between gap-x-3">
          <Text
            className={`min-w-0 grow basis-[160px] text-sm text-text-primary ${plated ? 'font-semibold' : ''}`}
          >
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
    ));

  const addExercise = (workoutIndex: number) =>
    readOnly ? null : (
      <View className={plated ? 'p-3' : 'mt-3'}>
        <ListAddButton
          label={t('workouts.planReview.addExercise')}
          onPress={() => setAddTarget({ workout: workoutIndex })}
        />
      </View>
    );

  const renderWorkout = (workout: ReviewWorkout, workoutIndex: number) =>
    plated ? (
      <PlatedBandCard
        key={workout.id}
        tone={listCardTone(workoutIndex)}
        plateTone={listCardTone(workoutIndex)}
        title={workoutTitle(workout, workoutIndex)}
        subtitle={workoutSummary(workout)}
        ruled
      >
        {emptyHint(workout)}
        {exerciseRows(workout, workoutIndex)}
        {addExercise(workoutIndex)}
      </PlatedBandCard>
    ) : (
      <SkinBox
        key={workout.id}
        className="rounded-card p-4"
        style={{ backgroundColor: theme.colors.background.card }}
      >
        <View className="mb-3 flex-row items-center gap-3">
          <View
            className="h-10 w-10 items-center justify-center rounded-full"
            style={{ backgroundColor: theme.colors.tint.primary10 }}
          >
            <Dumbbell size={theme.iconSize.sm} color={theme.colors.accent.primary} />
          </View>
          <View className="min-w-0 flex-1 gap-1">
            <Text className="text-base font-semibold text-text-primary">
              {workoutTitle(workout, workoutIndex)}
            </Text>
            <Text className="text-xs text-text-secondary">{workoutSummary(workout)}</Text>
          </View>
        </View>
        {emptyHint(workout)}
        {exerciseRows(workout, workoutIndex)}
        {addExercise(workoutIndex)}
      </SkinBox>
    );

  let modal = null;
  if (addTarget !== null) {
    modal = (
      <PlanReviewAddModal
        workoutIndex={addTarget === 'new' ? null : addTarget.workout}
        defaultName={t('workouts.plans.defaultDayName', { day: workouts.length + 1 })}
        onAdd={(target, exercise) => onChange(addReviewExercise(target, exercise))}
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
        onChangeSets={(sets) => onChange(editReviewExercise(position, { sets }))}
        onChangeProgression={(progression) =>
          onChange(editReviewExercise(position, { progression }))
        }
        onSwap={(exerciseId) => void swap(position, exerciseId)}
        onRemove={() => {
          onChange(removeReviewExercise(position));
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
          <Sticker
            size={theme.size['14']}
            flatClassName="h-16 w-16 items-center justify-center rounded-full bg-tint-primary"
            flatInk={theme.colors.accent.primary}
          >
            {(ink) => <Dumbbell size={theme.iconSize.xl} color={ink} />}
          </Sticker>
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
      {workouts.map(renderWorkout)}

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
