import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { DailySummaryCard } from '@/components/cards/DailySummaryCard/DailySummaryCard';
import { DailySummaryCardSkeleton } from '@/components/cards/DailySummaryCard/DailySummaryCardSkeleton';
import { DailySummaryEmptyState } from '@/components/cards/DailySummaryCard/DailySummaryEmptyState';
import { SetupNudgeCard } from '@/components/onboarding/SetupNudgeCard';
import { AnimatedContent } from '@/components/theme/AnimatedContent';
import type { DailyNutritionSummary } from '@/hooks/useDailyNutritionSummary';
import { useNeedsSetup } from '@/hooks/useNeedsSetup';
import { useNutritionLogs } from '@/hooks/useNutritionLogs';
import { useSetupNudge } from '@/hooks/useSetupNudge';

const SETUP_NUDGE_TRIGGERS_WITH_FOOD = ['food', 'workout'] as const;
const SETUP_NUDGE_TRIGGERS_WITHOUT_FOOD = ['workout'] as const;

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
  const { needsSetup, finishSetup } = useNeedsSetup();
  const { trigger: setupNudge, dismiss: dismissSetupNudge } = useSetupNudge(
    intuitiveEatingMode ? SETUP_NUDGE_TRIGGERS_WITHOUT_FOOD : SETUP_NUDGE_TRIGGERS_WITH_FOOD
  );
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
    return <DailySummaryCardSkeleton nutritionDisplay={nutritionDisplay} withWeeklyAverages />;
  }

  if (!nutritionGoal) {
    return (
      <AnimatedContent>
        {setupNudge ? (
          <SetupNudgeCard
            trigger={setupNudge}
            onFinish={finishSetup}
            onDismiss={dismissSetupNudge}
          />
        ) : (
          <DailySummaryEmptyState
            needsSetup={needsSetup}
            onSetGoals={needsSetup ? finishSetup : onSetGoals}
          />
        )}
      </AnimatedContent>
    );
  }

  return (
    <AnimatedContent>
      <DailySummaryCard
        calories={{
          consumed: dailyCalories.consumed,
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
        menu={{ accessibilityLabel: t('common.a11y.moreOptions'), onPress: onOpenMenu }}
      />
    </AnimatedContent>
  );
}
