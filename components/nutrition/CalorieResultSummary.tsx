import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { addOpacityToHex } from 'platework/theme/color';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { CalorieResultFrame } from '@/components/nutrition/CalorieResultFrame';
import { useTheme } from '@/hooks/useTheme';

export type CalorieResultSummaryProps = {
  formattedCalories: string;
  unitLabel: string;
  hasCalorieRange: boolean;
  formattedCalorieRange: string | null;
  dailyCalorieDeficit?: number | null;
  dailyCalorieSurplus?: number | null;
  goalLabel?: string | null;
  formatEnergyWithUnit: (kcal: number) => string;
};

/** Displays the primary daily calorie target, optional range/delta, and goal label inside CalorieResultFrame. */
export function CalorieResultSummary({
  formattedCalories,
  unitLabel,
  hasCalorieRange,
  formattedCalorieRange,
  dailyCalorieDeficit,
  dailyCalorieSurplus,
  goalLabel,
  formatEnergyWithUnit,
}: CalorieResultSummaryProps) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const { t } = useTranslation();

  let calorieDeltaLabel: string | null = null;
  if (dailyCalorieDeficit != null) {
    calorieDeltaLabel = t('nutritionGoals.results.dailyDeficit', {
      kcal: formatEnergyWithUnit(dailyCalorieDeficit),
    });
  } else if (dailyCalorieSurplus != null) {
    calorieDeltaLabel = t('nutritionGoals.results.dailySurplus', {
      kcal: formatEnergyWithUnit(dailyCalorieSurplus),
    });
  }

  return (
    <CalorieResultFrame>
      {(ink) => (
        <>
          <Text
            className="mb-1 text-sm font-semibold"
            style={{
              color: addOpacityToHex(ink, 0.8),
              fontSize: theme.typography.fontSize.sm,
              fontWeight: theme.typography.fontWeight.semibold,
            }}
          >
            {t('nutritionGoals.results.dailyCalorieTarget')}
          </Text>

          <View className="flex-row items-baseline gap-2">
            <Text
              className="text-5xl font-bold"
              style={{
                color: ink,
                fontSize: theme.typography.fontSize['5xl'],
                fontWeight: theme.typography.fontWeight.bold,
                paddingRight: theme.skin.outline.regular,
                ...displayFont,
              }}
            >
              {formattedCalories}
            </Text>
            <Text
              className="text-xl font-bold"
              style={{
                color: addOpacityToHex(ink, 0.9),
                fontSize: theme.typography.fontSize.xl,
                fontWeight: theme.typography.fontWeight.bold,
                ...displayFont,
              }}
            >
              {unitLabel}
            </Text>
          </View>

          {hasCalorieRange && formattedCalorieRange != null ? (
            <View className="mt-2">
              <Text
                className="text-sm font-medium"
                style={{
                  color: addOpacityToHex(ink, 0.7),
                  fontSize: theme.typography.fontSize.sm,
                  fontWeight: theme.typography.fontWeight.medium,
                }}
              >
                {t('nutritionGoals.results.calorieRange', {
                  range: formattedCalorieRange,
                })}
              </Text>
              <Text
                className="mt-1 text-xs"
                style={{
                  color: addOpacityToHex(ink, 0.65),
                  fontSize: theme.typography.fontSize.xxs,
                  fontWeight: theme.typography.fontWeight.normal,
                }}
              >
                {t('nutritionGoals.results.bodyFatUncertaintyNote')}
              </Text>
            </View>
          ) : null}

          {calorieDeltaLabel ? (
            <View className="mt-3">
              <Text
                className="text-sm font-medium"
                style={{
                  color: addOpacityToHex(ink, 0.9),
                  fontSize: theme.typography.fontSize.sm,
                  fontWeight: theme.typography.fontWeight.medium,
                }}
              >
                {calorieDeltaLabel}
              </Text>
            </View>
          ) : null}

          {goalLabel ? (
            <View
              className="mt-4 flex-row items-center justify-between border-t pt-4"
              style={{
                borderTopColor: addOpacityToHex(ink, 0.15),
                borderTopWidth: 1,
                marginTop: theme.spacing.margin.md,
                paddingTop: theme.spacing.padding.md,
              }}
            >
              <Text
                className="text-xs font-medium"
                style={{
                  color: addOpacityToHex(ink, 0.7),
                  fontSize: theme.typography.fontSize.xxs,
                  fontWeight: theme.typography.fontWeight.medium,
                }}
              >
                {t(`nutritionGoals.results.goalLabels.${goalLabel}`)}
              </Text>
            </View>
          ) : null}
        </>
      )}
    </CalorieResultFrame>
  );
}
