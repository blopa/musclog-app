import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFoodMass } from '@/hooks/useFoodMass';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import { blurFilter } from '@/utils/blurFilter';
import type { MealShareSummary } from '@/utils/share/shareEnvelope';

interface OpticalMealSharePreviewProps {
  summary: MealShareSummary;
}

export function OpticalMealSharePreview({ summary }: OpticalMealSharePreviewProps) {
  const { t } = useTranslation();
  const { formatRoundedDecimal } = useFormatAppNumber();
  const { formatMass } = useFoodMass();
  const { formatEnergyWithUnit } = useEnergyUnit();
  const { intuitiveEatingMode } = useSettings();

  return (
    <View className="gap-4">
      <View className="gap-1">
        <Text className="text-xl font-bold text-text-primary">{summary.name}</Text>
        {summary.description ? (
          <Text className="text-sm text-text-secondary">{summary.description}</Text>
        ) : null}
      </View>

      <Text
        className="text-sm font-semibold text-text-primary"
        style={intuitiveEatingMode ? blurFilter(4) : undefined}
      >
        {t('food.meals.manageMealData.caloriesMacrosFormat', {
          calories: formatEnergyWithUnit(intuitiveEatingMode ? 0 : summary.totals.calories),
          carbs: formatRoundedDecimal(intuitiveEatingMode ? 0 : summary.totals.carbs, 1),
          fat: formatRoundedDecimal(intuitiveEatingMode ? 0 : summary.totals.fat, 1),
          protein: formatRoundedDecimal(intuitiveEatingMode ? 0 : summary.totals.protein, 1),
        })}
      </Text>

      <View className="gap-2">
        {summary.ingredients.map((ingredient, index) => {
          const amount = formatRoundedDecimal(ingredient.amount, 2);
          let line: string;
          if (ingredient.unit === 'g') {
            line = t('opticalTransfer.share.ingredientGrams', {
              amount: formatMass(ingredient.amount),
              name: ingredient.name,
            });
          } else if (ingredient.unit === 'serving') {
            line = t('opticalTransfer.share.ingredientServings', {
              amount,
              name: ingredient.name,
            });
          } else {
            line = t('opticalTransfer.share.ingredientPortions', {
              amount,
              name: ingredient.name,
              portion: ingredient.portionName,
            });
          }

          return (
            <Text className="text-sm text-text-secondary" key={`${ingredient.name}-${index}`}>
              {line}
            </Text>
          );
        })}
      </View>

      {summary.hasImage ? (
        <Text className="text-sm text-text-secondary">{t('opticalTransfer.share.hasPhoto')}</Text>
      ) : null}
    </View>
  );
}
