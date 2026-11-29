import { Check } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Image, Text, View } from 'react-native';

import Exercise from '@/database/models/Exercise';
import { useIsCramped } from '@/hooks/useIsCramped';
import { useTheme } from '@/hooks/useTheme';

import { PARTIALS_COLUMN_FLEX, SetData, SetRow, WEIGHT_COLUMN_FLEX } from './WorkoutHistorySetRow';

/**
 * Exercise data for display in workout history.
 * Extends Exercise model fields with UI-specific properties.
 */
export type ExerciseData = Pick<Exercise, 'id' | 'name'> & {
  time: string;
  exerciseNumber: number;
  image?: any;
  sets: SetData[];
  setProgress?: number[]; // Progress percentage for each set (0-100)
  /** The unit this exercise's weights are shown in (its own override, else the account's). */
  weightUnitKey?: 'workoutSession.kg' | 'workoutSession.lb';
};

type ExerciseItemProps = {
  exercise: ExerciseData;
  isLast: boolean;
  weightUnitKey?: 'workoutSession.kg' | 'workoutSession.lb';
  isPreview?: boolean;
};

export function ExerciseItem({
  exercise,
  isLast,
  weightUnitKey = 'workoutSession.kg',
  isPreview = false,
}: ExerciseItemProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  // The table is indented past the timeline; a cramped layout needs that room for its columns.
  const isCramped = useIsCramped();
  const hasCurrentSet = exercise.sets.some((set) => set.isCurrent && !set.isSkipped);

  return (
    <View className="relative mb-6">
      {/* Timeline line */}
      {!isLast ? (
        <View
          className="absolute top-12 w-0.5"
          style={{
            bottom: -theme.spacing.padding.xl,
            left: theme.spacing.gap.lg,
            backgroundColor: theme.colors.border.light,
          }}
        />
      ) : null}

      {/* Exercise Header */}
      <View className="relative z-10 mb-3 flex-row items-center gap-3">
        {/* Checkmark Icon */}
        <View
          className="h-10 w-10 shrink-0 items-center justify-center rounded-full border-2"
          style={{
            borderColor: hasCurrentSet ? theme.colors.accent.primary : theme.colors.border.light,
            backgroundColor: theme.colors.background.primary,
          }}
        >
          <Check
            size={theme.iconSize.lg}
            color={hasCurrentSet ? theme.colors.accent.primary : theme.colors.text.tertiary}
          />
        </View>

        {/* Exercise Info */}
        <View className="flex-1">
          <View className="mb-1 flex-row items-center gap-2">
            <Text className="text-sm font-semibold text-text-secondary">{exercise.time}</Text>
            <View
              className="h-1 w-1 rounded-full"
              style={{ backgroundColor: theme.colors.text.secondary }}
            />
            <Text className="text-sm font-medium text-text-secondary">
              {t('workoutHistory.exercise', { number: exercise.exerciseNumber })}
            </Text>
          </View>
          <Text className="text-lg font-semibold text-text-primary">{exercise.name}</Text>
        </View>

        {/* Exercise Image */}
        {exercise.image ? (
          <View className="h-8 w-8 overflow-hidden rounded-control border border-border-light">
            <Image source={exercise.image} className="h-full w-full" resizeMode="cover" />
          </View>
        ) : null}
      </View>

      {/* Sets Table */}
      <View className={isCramped ? '' : 'ml-5 pl-8'}>
        <View
          className="overflow-hidden rounded-control border"
          style={{
            backgroundColor: theme.colors.background.card,
            borderColor: theme.colors.border.accent,
          }}
        >
          {/* Table Header */}
          <View
            // px-2 matches the rows' container padding below, so each header sits over its values.
            className="flex-row border-b px-2"
            style={{
              borderBottomColor: theme.colors.border.light,
              backgroundColor: theme.colors.background.ink3,
            }}
          >
            <View className="w-6 items-center py-2">
              <Text className="text-xs font-semibold text-text-secondary">#</Text>
            </View>
            <View className="min-w-0 items-center px-0.5 py-2" style={{ flex: WEIGHT_COLUMN_FLEX }}>
              <Text className="text-center text-xs font-semibold text-text-secondary">
                {t('workoutSession.weight')}
              </Text>
            </View>
            <View className="min-w-0 flex-1 items-center px-0.5 py-2">
              <Text className="text-center text-xs font-semibold text-text-secondary">
                {t('workoutSession.reps')}
              </Text>
            </View>
            {!isPreview ? (
              <View
                className="min-w-0 items-center px-0.5 py-2"
                style={{ flex: PARTIALS_COLUMN_FLEX }}
              >
                <Text className="text-center text-xs font-semibold text-text-secondary">
                  {t('workoutSession.partials')}
                </Text>
              </View>
            ) : null}
          </View>

          {/* Sets Rows */}
          <View className="gap-1 p-2">
            {exercise.sets.map((set, index) => (
              <SetRow
                key={set.setNumber}
                set={set}
                isLast={index === exercise.sets.length - 1}
                isPreview={isPreview}
                weightUnitSuffix={t(weightUnitKey)}
              />
            ))}
          </View>

          {/* Progress Bars */}
          {exercise.setProgress && exercise.setProgress.length > 0 ? (
            <View
              className="flex-row items-end gap-1 border-t px-4 pb-3 pt-1"
              style={{
                borderTopColor: theme.colors.border.light,
                height: theme.size['12'],
              }}
            >
              {exercise.setProgress.map((progress, index) => {
                const isSkipped = exercise.sets[index]?.isSkipped ?? false;
                const isCurrent = (exercise.sets[index]?.isCurrent ?? false) && !isSkipped;
                let labelColor = theme.colors.text.tertiary;
                if (isSkipped) {
                  labelColor = theme.colors.text.tertiary;
                } else if (isCurrent) {
                  labelColor = theme.colors.accent.primary;
                }

                return (
                  <View key={index} className="flex-1 gap-1">
                    <View
                      className="h-1 overflow-hidden rounded-full"
                      style={{ backgroundColor: theme.colors.background.cardElevated }}
                    >
                      <View
                        className="h-full rounded-full"
                        style={{
                          width: `${progress}%`,
                          backgroundColor: isCurrent
                            ? theme.colors.accent.primary
                            : theme.colors.status.info,
                        }}
                      />
                    </View>
                    <Text
                      className="text-xs"
                      style={{
                        color: labelColor,
                        fontWeight: isCurrent ? 'bold' : 'normal',
                        textDecorationLine: isSkipped
                          ? ('line-through' as const)
                          : ('none' as const),
                      }}
                    >
                      {t('workoutHistory.set', { number: index + 1 })}
                    </Text>
                  </View>
                );
              })}
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}
