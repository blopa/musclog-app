import { Trophy } from 'lucide-react-native';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Button } from '@/components/theme/Button';
import { SKELETON_HIDDEN_PROPS, useSkeletonMask } from '@/components/theme/SkeletonLoader';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useIsCramped } from '@/hooks/useIsCramped';
import { useMeasuredWidth } from '@/hooks/useMeasuredWidth';
import { useTheme } from '@/hooks/useTheme';
import { fitLabelFontSize, lineHeightFor } from '@/utils/fitText';

import { GenericCard } from './GenericCard';

type WeeklyStreakCardProps = {
  workoutsThisWeek: number;
  weeklyGoal?: number | null;
  streakDays: number;
  bestStreakDays: number;
  bestStreakLabel: string;
  streakLabel?: string;
  hideBestStreak?: boolean;
  hideStreak?: boolean;
  onCreateWorkoutGoalPress?: () => void;
  isLoading?: boolean;
};

export function WeeklyStreakCard({
  workoutsThisWeek,
  weeklyGoal,
  streakDays,
  bestStreakDays,
  bestStreakLabel,
  streakLabel,
  hideBestStreak = false,
  hideStreak = false,
  onCreateWorkoutGoalPress,
  isLoading = false,
}: WeeklyStreakCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();

  const hasWorkoutGoal = weeklyGoal != null && weeklyGoal > 0;
  const dots = hasWorkoutGoal
    ? Array.from({ length: weeklyGoal }, (_, index) => index < workoutsThisWeek)
    : [];
  const bestStreakDaysLabel = t('weeklyStreakCard.days', {
    value: formatInteger(bestStreakDays),
  });
  const dotSize = 16;
  const mask = useSkeletonMask(isLoading, theme.colors.background.ink10);
  const isCramped = useIsCramped();
  const weekColumn = useMeasuredWidth();
  const streakColumn = useMeasuredWidth();

  const fitWords = (text: string, column: ReturnType<typeof useMeasuredWidth>) =>
    fitLabelFontSize(text, column.width, {
      maxSize: theme.typography.fontSize.xl,
      minSize: theme.typography.fontSize.sm,
      fontScale: column.fontScale,
    });
  const workoutsThisWeekLabel = t('weeklyStreakCard.workoutsThisWeek');
  const workoutsSize = fitWords(workoutsThisWeekLabel, weekColumn);
  const streakText = streakLabel ?? t('weeklyStreakCard.dayStreak');
  const streakSize = fitWords(streakText, streakColumn);

  const workoutsThisWeekText = (
    <Text
      className="font-medium text-text-primary"
      style={{ fontSize: workoutsSize, lineHeight: lineHeightFor(workoutsSize, 1.3) }}
    >
      <Text className="font-bold">{formatInteger(workoutsThisWeek)}</Text>
      {` ${workoutsThisWeekLabel}`}
    </Text>
  );

  const skeletonLine = (
    <Text style={{ fontSize: theme.typography.fontSize.xl, lineHeight: 26 }}> </Text>
  );
  const workoutsThisWeekContent = isLoading ? (
    <>
      {mask(skeletonLine, 'w-full')}
      {mask(skeletonLine, 'w-3/5')}
    </>
  ) : (
    workoutsThisWeekText
  );

  let weekColumnClass = 'flex-1 justify-center px-5 py-3';
  if (isCramped) {
    weekColumnClass = hideStreak ? 'px-5 py-4' : 'px-5 py-3';
  } else if (hideStreak) {
    weekColumnClass = 'flex-1 justify-center px-5 py-4';
  }

  const card = (
    <GenericCard variant="raised">
      <View
        className={isCramped ? 'flex-col' : 'flex-row items-stretch'}
        style={hideStreak ? undefined : { minHeight: 126 }}
      >
        <View className={weekColumnClass}>
          <View onLayout={weekColumn.onLayout}>
            {!hasWorkoutGoal && onCreateWorkoutGoalPress ? (
              <View className="mt-2 justify-center">
                <Button
                  label={t('weeklyStreakCard.setWeeklyGoal')}
                  onPress={onCreateWorkoutGoalPress}
                  size="sm"
                  variant="accent"
                  width="full"
                />
              </View>
            ) : (
              <>
                {workoutsThisWeekContent}

                {hasWorkoutGoal ? (
                  <View className="mt-4 h-6 flex-row items-center">
                    {dots.map((filled, index) => (
                      <Fragment key={index}>
                        {index > 0 ? (
                          <View
                            className="flex-1"
                            style={{
                              backgroundColor: filled
                                ? theme.colors.accent.primary30
                                : theme.colors.background.ink10,
                              height: theme.borderWidth.thin,
                            }}
                          />
                        ) : null}
                        <View
                          style={{
                            width: dotSize,
                            height: dotSize,
                            borderRadius: dotSize / 2,
                            backgroundColor: filled
                              ? theme.colors.accent.primary
                              : theme.colors.background.ink10,
                          }}
                        />
                      </Fragment>
                    ))}
                  </View>
                ) : null}
              </>
            )}
          </View>
        </View>

        {hideStreak ? null : (
          <>
            <View
              className={isCramped ? 'mx-5 h-px' : 'my-5 w-px'}
              style={{ backgroundColor: theme.colors.border.default }}
            />

            <View className={isCramped ? 'px-5 py-3' : 'flex-1 justify-center px-4 py-3'}>
              <View onLayout={streakColumn.onLayout}>
                <View className="flex-row flex-wrap items-baseline gap-x-1.5">
                  {mask(
                    <Text
                      className="font-bold text-text-primary"
                      numberOfLines={1}
                      style={{ fontSize: theme.typography.fontSize['4xl'], lineHeight: 40 }}
                    >
                      {formatInteger(streakDays)}
                    </Text>
                  )}
                  {mask(
                    <Text
                      className="shrink font-bold text-text-primary"
                      style={{ fontSize: streakSize, lineHeight: lineHeightFor(streakSize, 1.25) }}
                    >
                      {streakText}
                    </Text>,
                    'shrink'
                  )}
                </View>

                {hideBestStreak ? null : (
                  <View className="mt-2 flex-row items-center gap-1.5">
                    {mask(
                      <Trophy
                        size={theme.iconSize.lg}
                        color={theme.colors.accent.primary}
                        fill={theme.colors.accent.primary}
                        strokeWidth={theme.strokeWidth.medium}
                      />,
                      'self-center'
                    )}
                    {mask(
                      <View
                        className="min-w-0 flex-1 flex-row flex-wrap content-center items-center gap-x-1 rounded-inner px-2.5 py-1"
                        style={{ minHeight: 30, backgroundColor: theme.colors.accent.primary20 }}
                      >
                        <Text
                          className="shrink text-text-secondary"
                          style={{
                            fontSize: theme.typography.fontSize.xs,
                            fontWeight: theme.typography.fontWeight.semibold,
                          }}
                        >
                          {bestStreakLabel}:
                        </Text>
                        <Text
                          className="font-bold text-text-primary"
                          style={{ fontSize: theme.typography.fontSize.xs }}
                        >
                          {bestStreakDaysLabel}
                        </Text>
                      </View>,
                      'min-w-0 flex-1'
                    )}
                  </View>
                )}
              </View>
            </View>
          </>
        )}
      </View>
    </GenericCard>
  );

  if (!isLoading) {
    return card;
  }

  return <View {...SKELETON_HIDDEN_PROPS}>{card}</View>;
}
