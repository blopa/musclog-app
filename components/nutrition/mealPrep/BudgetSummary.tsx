import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { PlatedStatTile } from '@/components/skin/PlatedStatTile';
import { ProgressBar } from '@/components/theme/ProgressBar';
import { SectionLabel } from '@/components/theme/SectionLabel';
import { useTheme } from '@/hooks/useTheme';
import { mealPrep } from '@/services/mealPrep';
import { isPlated, MACRO_TONES } from '@/utils/skin';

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
  const plated = isPlated(theme.skin);
  const values = current?.unallocated;
  const calories = { label: t('nutrition.calories'), value: `${num(values?.calories ?? 0)} kcal` };
  const macros = [
    { label: t('nutrition.protein'), value: `${num(values?.protein ?? 0)} g` },
    { label: t('nutrition.carbs'), value: `${num(values?.carbs ?? 0)} g` },
    { label: t('nutrition.fat'), value: `${num(values?.fat ?? 0)} g` },
    { label: t('nutrition.fiber'), value: `${num(values?.fiber ?? 0)} g` },
  ];

  return (
    <GenericCard variant="flat">
      <View className="gap-3 p-4">
        <View className="flex-row flex-wrap items-start justify-between gap-3">
          {valid ? (
            <SectionLabel size="question">
              {t('meals.prep.unallocated', { percent: num(100 - sum) })}
            </SectionLabel>
          ) : (
            <PrepNote tone="error">{t('meals.prep.budgetOver')}</PrepNote>
          )}
          {valid && values && !intuitiveEatingMode ? (
            <View className="min-w-[110px] flex-1 items-end gap-1">
              <Text className="text-xs text-text-secondary">{calories.label}</Text>
              <Text className="text-base font-semibold tabular-nums text-text-primary">
                {calories.value}
              </Text>
            </View>
          ) : null}
        </View>
        <ProgressBar percent={valid ? 100 - sum : 100} />
        {valid && values && !intuitiveEatingMode ? (
          <View className={`flex-row flex-wrap gap-2 ${plated ? 'gap-y-2' : ''}`}>
            {plated
              ? macros.map(({ label, value }, index) => {
                  const tone =
                    index === 3
                      ? 'cyan'
                      : MACRO_TONES[label.toLowerCase() as keyof typeof MACRO_TONES];
                  return <PlatedStatTile key={label} tone={tone} label={label} value={value} />;
                })
              : macros.map(({ label, value }) => (
                  <View key={label} className="w-[48%] gap-1 py-1.5">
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
