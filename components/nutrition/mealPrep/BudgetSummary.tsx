import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { ProgressBar } from '@/components/theme/ProgressBar';
import { useTheme } from '@/hooks/useTheme';
import { mealPrep } from '@/services/mealPrep';

import { PrepNote, usePrepFormat } from './mealPrepUi';

type MacroPreview = Awaited<ReturnType<typeof mealPrep.previewBudgets>>;

export function BudgetSummary({
  sum,
  valid,
  current,
  intuitiveEatingMode,
}: {
  sum: number;
  valid: boolean;
  current: MacroPreview | undefined;
  intuitiveEatingMode: boolean;
}) {
  const { t, num } = usePrepFormat();
  const theme = useTheme();
  const values = current?.unallocated;
  const macros = [
    { label: t('nutrition.calories'), value: `${num(values?.calories ?? 0)} kcal` },
    { label: t('nutrition.protein'), value: `${num(values?.protein ?? 0)} g` },
    { label: t('nutrition.carbs'), value: `${num(values?.carbs ?? 0)} g` },
    { label: t('nutrition.fat'), value: `${num(values?.fat ?? 0)} g` },
    { label: t('nutrition.fiber'), value: `${num(values?.fiber ?? 0)} g` },
  ];

  return (
    <GenericCard variant="flat">
      <View className="gap-3 p-4">
        {valid ? (
          <Text className="text-base font-semibold text-text-primary">
            {t('meals.prep.unallocated', { percent: num(100 - sum) })}
          </Text>
        ) : (
          <Text style={{ color: theme.colors.status.error }}>{t('meals.prep.budgetOver')}</Text>
        )}
        <ProgressBar percent={Math.min(100, sum)} />
        {valid && values && !intuitiveEatingMode ? (
          <View className="flex-row flex-wrap gap-3">
            {macros.map(({ label, value }) => (
              <View key={label} className="min-w-[85px] flex-1 gap-1">
                <Text className="text-xs text-text-secondary">{label}</Text>
                <Text className="text-sm font-semibold tabular-nums text-text-primary">
                  {value}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
        {valid && current && !current.targets ? (
          <PrepNote>{t('meals.prep.noTargets')}</PrepNote>
        ) : null}
      </View>
    </GenericCard>
  );
}
