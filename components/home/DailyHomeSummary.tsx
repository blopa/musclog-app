import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { DailySummaryCard } from '@/components/cards/DailySummaryCard/DailySummaryCard';
import { DailySummaryEmptyState } from '@/components/cards/DailySummaryCard/DailySummaryEmptyState';
import { AnimatedContent } from '@/components/theme/AnimatedContent';
import { MenuButton } from '@/components/theme/MenuButton';
import type { DailyNutritionSummary } from '@/hooks/useDailyNutritionSummary';
import { useNutritionLogs } from '@/hooks/useNutritionLogs';
import { useTheme } from '@/hooks/useTheme';

const PLACEHOLDER_MACRO = { value: 100, goal: 200 };
const PLACEHOLDER_MACROS = {
  protein: PLACEHOLDER_MACRO,
  carbs: PLACEHOLDER_MACRO,
  fats: PLACEHOLDER_MACRO,
  fiber: PLACEHOLDER_MACRO,
};
const PLACEHOLDER_CALORIES = { consumed: 1000, remaining: 1000, goal: 2000 };
const PLACEHOLDER_AVERAGES = { calories: 1000, protein: 100, carbs: 100, fats: 100, fiber: 10 };

type DailyHomeSummaryProps = {
  date: Date;
  summary: DailyNutritionSummary;
  intuitiveEatingMode: boolean;
  nutritionDisplay: string;
  onOpenMenu: () => void;
  onSetGoals: () => void;
};

export function DailyHomeSummary({
  date,
  summary,
  intuitiveEatingMode,
  nutritionDisplay,
  onOpenMenu,
  onSetGoals,
}: DailyHomeSummaryProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const {
    calories: dailyCalories,
    macros: dailyMacros,
    secondaryNutrients: dailySecondaryNutrients,
    nutritionGoal,
    isLoading: isLoadingNutritionSummary,
  } = summary;

  const weeklyRange = useMemo(() => {
    const end = new Date(date);
    end.setDate(end.getDate() - 1);
    const start = new Date(date);
    start.setDate(start.getDate() - 7);
    return { start, end };
  }, [date]);

  const { rangeNutrients: weeklyNutrients } = useNutritionLogs({
    mode: 'range',
    startDate: weeklyRange.start,
    endDate: weeklyRange.end,
    visible: nutritionGoal != null,
  });

  if (isLoadingNutritionSummary) {
    return (
      <DailySummaryCard
        isLoading
        calories={PLACEHOLDER_CALORIES}
        macros={PLACEHOLDER_MACROS}
        nutritionDisplay={nutritionDisplay}
        weeklyAverages={PLACEHOLDER_AVERAGES}
      />
    );
  }

  if (!nutritionGoal) {
    return (
      <AnimatedContent>
        <DailySummaryEmptyState onSetGoals={onSetGoals} />
      </AnimatedContent>
    );
  }

  return (
    <AnimatedContent>
      <DailySummaryCard
        calories={{
          consumed: dailyCalories.consumed,
          remaining: dailyCalories.remaining,
          goal: dailyCalories.goal,
        }}
        macros={{
          protein: {
            value: dailyMacros.protein.value,
            goal: dailyMacros.protein.goal,
          },
          carbs: {
            value: dailyMacros.carbs.value,
            goal: dailyMacros.carbs.goal,
          },
          fats: {
            value: dailyMacros.fat.value,
            goal: dailyMacros.fat.goal,
          },
          fiber: {
            value: dailyMacros.fiber.value,
            goal: dailyMacros.fiber.goal,
          },
        }}
        secondaryNutrients={dailySecondaryNutrients}
        intuitiveMode={intuitiveEatingMode}
        nutritionDisplay={nutritionDisplay}
        weeklyAverages={
          weeklyNutrients?.dailyAverages
            ? {
                calories: weeklyNutrients.dailyAverages.calories,
                protein: weeklyNutrients.dailyAverages.protein,
                carbs: weeklyNutrients.dailyAverages.carbs,
                fats: weeklyNutrients.dailyAverages.fat,
                fiber: weeklyNutrients.dailyAverages.fiber,
              }
            : undefined
        }
        menuButton={
          <MenuButton
            accessibilityLabel={t('common.a11y.moreOptions')}
            onPress={onOpenMenu}
            size="sm"
            color={theme.colors.colorfulCard.ink}
          />
        }
      />
    </AnimatedContent>
  );
}
