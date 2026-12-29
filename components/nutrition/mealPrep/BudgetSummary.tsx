import { GenericCard } from 'platework/src/components/GenericCard';
import { ProgressBar } from 'platework/src/components/ProgressBar';
import { SectionLabel } from 'platework/src/components/SectionLabel';
import { Text, View } from 'react-native';

import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useIntakeMask } from '@/hooks/useIntakeMask';
import type { MealPrepBudget } from '@/services/mealPrepTypes';

import { MealPrepMacroTiles } from './MealPrepMacroTiles';
import { usePrepFormat } from './mealPrepUi';

export function BudgetSummary({
  sum,
  current,
}: {
  sum: number;
  current: MealPrepBudget | undefined;
}) {
  const { t, num } = usePrepFormat();
  const { formatEnergyWithUnit } = useEnergyUnit();
  const intake = useIntakeMask();
  const { targets, unallocated } = current ?? {};
  // Use the rounded allocation, not a second percentage calculation: the summary should
  // match the amounts shown in the individual meal rows even at rounding boundaries.
  const values =
    targets && unallocated
      ? {
          calories: targets.calories - unallocated.calories,
          protein: targets.protein - unallocated.protein,
          carbs: targets.carbs - unallocated.carbs,
          fat: targets.fat - unallocated.fat,
          fiber: targets.fiber - unallocated.fiber,
        }
      : undefined;

  return (
    <GenericCard variant="flat">
      <View className="gap-3 p-4" testID="meal-budget-summary">
        <View className="flex-row items-start justify-between gap-3">
          <SectionLabel size="question" className="min-w-0 flex-1">
            {t('meals.prep.allocated', { percent: num(sum) })}
          </SectionLabel>
          {!intake.isHidden ? (
            <View className="shrink-0 items-end gap-1">
              <Text className="text-xs text-text-secondary">{t('nutrition.calories')}</Text>
              <Text className="text-base font-semibold tabular-nums text-text-primary">
                {values ? formatEnergyWithUnit(values.calories) : '—'}
              </Text>
            </View>
          ) : null}
        </View>
        <ProgressBar percent={sum} animate />
        {!intake.isHidden ? <MealPrepMacroTiles values={values} /> : null}
      </View>
    </GenericCard>
  );
}
