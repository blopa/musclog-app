import { ChevronRight, Dumbbell } from 'lucide-react-native';
import { ChevronIndicator } from 'platework/src/components/ChevronIndicator';
import { ListAddButton } from 'platework/src/components/ListAddButton';
import { PlatedBandCard } from 'platework/src/skin/PlatedBandCard';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { isPlated, listCardTones } from 'platework/src/theme/skin';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import type { ReviewExercise, ReviewWorkout } from '@/utils/planReview/model';

type PlanReviewWorkoutCardProps = {
  workout: ReviewWorkout;
  workoutIndex: number;
  readOnly: boolean;
  figuresFor: (exercise: ReviewExercise) => string;
  onExercisePress: (exerciseIndex: number) => void;
  onAddExercise: () => void;
};

export function PlanReviewWorkoutCard({
  workout,
  workoutIndex,
  readOnly,
  figuresFor,
  onExercisePress,
  onAddExercise,
}: PlanReviewWorkoutCardProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { formatInteger } = useFormatAppNumber();
  const plated = isPlated(theme.skin);
  const countOptions = (count: number) => ({ count, formattedCount: formatInteger(count) });
  const title = workout.name || t('workouts.plans.defaultDayName', { day: workoutIndex + 1 });
  const summary = t('common.joinDot', {
    first: t('workouts.planReview.exerciseCount', countOptions(workout.exercises.length)),
    second: t(
      'workouts.planReview.setCount',
      countOptions(workout.exercises.reduce((total, exercise) => total + exercise.sets.length, 0))
    ),
  });

  const emptyHint =
    workout.exercises.length === 0 && !readOnly ? (
      <Text className={`text-sm text-text-secondary ${plated ? 'p-4' : 'mb-3'}`}>
        {t('workouts.planReview.emptyWorkoutHint')}
      </Text>
    ) : null;

  const exerciseRows = workout.exercises.map((exercise, exerciseIndex) => (
    <Pressable
      key={exercise.id}
      accessibilityRole="button"
      className={`min-h-12 flex-row items-center gap-3 py-3 active:opacity-70 ${plated ? 'px-4' : 'border-t border-border-default'}`}
      disabled={readOnly}
      onPress={() => onExercisePress(exerciseIndex)}
    >
      <View className="min-w-0 flex-1 flex-row flex-wrap items-center justify-between gap-x-3">
        <Text
          className={`min-w-0 grow basis-[160px] text-sm text-text-primary ${plated ? 'font-semibold' : ''}`}
        >
          {exercise.name}
        </Text>
        <Text className="max-w-full shrink-0 text-sm tabular-nums text-text-secondary">
          {figuresFor(exercise)}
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

  const addExercise = readOnly ? null : (
    <View className={plated ? 'p-3' : 'mt-3'}>
      <ListAddButton label={t('workouts.planReview.addExercise')} onPress={onAddExercise} />
    </View>
  );

  if (plated) {
    return (
      <PlatedBandCard {...listCardTones(workoutIndex)} title={title} subtitle={summary} ruled>
        {emptyHint}
        {exerciseRows}
        {addExercise}
      </PlatedBandCard>
    );
  }

  return (
    <SkinBox className="rounded-card p-4" style={{ backgroundColor: theme.colors.background.card }}>
      <View className="mb-3 flex-row items-center gap-3">
        <View
          className="h-10 w-10 items-center justify-center rounded-full"
          style={{ backgroundColor: theme.colors.tint.primary10 }}
        >
          <Dumbbell size={theme.iconSize.sm} color={theme.colors.accent.primary} />
        </View>
        <View className="min-w-0 flex-1 gap-1">
          <Text className="text-base font-semibold text-text-primary">{title}</Text>
          <Text className="text-xs text-text-secondary">{summary}</Text>
        </View>
      </View>
      {emptyHint}
      {exerciseRows}
      {addExercise}
    </SkinBox>
  );
}
