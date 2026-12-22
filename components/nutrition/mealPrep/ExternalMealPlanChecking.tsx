import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, useWindowDimensions, View } from 'react-native';

import { LoggyPose } from '@/components/LoggyPose';
import { StatStrip, type StatStripItem } from '@/components/StatStrip';
import { ProgressBar } from '@/components/theme/ProgressBar';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import type { MealPlanCheckProgress } from '@/services/mealPlanIngredientResolution';
import type { MealPlanSummary } from '@/utils/mealPlanSummary';
import { isPlated } from '@/utils/skin';

const LOGGY_HEIGHT = { min: 140, max: 260, windowShare: 0.3 } as const;

type ExternalMealPlanCheckingProps = {
  summary: MealPlanSummary;
  progress: MealPlanCheckProgress;
};

export function ExternalMealPlanChecking({ summary, progress }: ExternalMealPlanCheckingProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { formatInteger } = useFormatAppNumber();
  const { height: windowHeight } = useWindowDimensions();
  const platedSkin = isPlated(theme.skin) ? theme.skin : undefined;

  const stat = (key: string, value: number, label: string): StatStripItem => ({
    key,
    value: formatInteger(value),
    label,
    valueColor: theme.colors.text.primary,
  });

  return (
    <View className="items-center gap-8 px-4 py-8">
      <LoggyPose
        pose="thinking"
        height={Math.min(
          LOGGY_HEIGHT.max,
          Math.max(LOGGY_HEIGHT.min, windowHeight * LOGGY_HEIGHT.windowShare)
        )}
      />
      <View className="w-full items-center gap-3">
        <Text className="text-center text-2xl font-bold text-text-primary">{summary.name}</Text>
        <View className="w-full items-center gap-2" accessibilityLiveRegion="polite">
          <ActivityIndicator size="small" color={theme.colors.accent.primary} />
          <Text className="text-center text-base text-text-secondary">
            {t('food.externalMealPlan.checking')}
          </Text>
        </View>
      </View>
      <StatStrip
        boxed
        className="w-full"
        size="lg"
        platedSkin={platedSkin}
        items={[
          stat('recipes', summary.recipes, t('food.externalMealPlan.statRecipes')),
          stat('meals', summary.meals, t('food.externalMealPlan.statMeals')),
          stat('ingredients', summary.ingredients, t('food.externalMealPlan.statIngredients')),
        ]}
        palette={{
          background: theme.colors.background.card,
          border: theme.colors.border.light,
          label: theme.colors.text.secondary,
          unit: theme.colors.text.secondary,
        }}
      />
      {progress.total > 0 ? (
        <View className="w-full gap-2">
          <ProgressBar animate percent={(progress.checked / progress.total) * 100} />
          <View className="flex-row flex-wrap items-center gap-x-3">
            <Text className="grow basis-[140px] text-sm text-text-secondary">
              {t('food.externalMealPlan.checkingFoods')}
            </Text>
            <Text className="ml-auto shrink-0 text-sm font-semibold tabular-nums text-text-primary">
              {t('food.externalMealPlan.checkingCount', {
                checked: formatInteger(progress.checked),
                total: formatInteger(progress.total),
              })}
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}
