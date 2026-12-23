import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import { blurFilter } from '@/utils/blurFilter';
import type { FoodShareSummary } from '@/utils/share/shareEnvelope';
import { getMassUnitLabel, gramsToDisplay } from '@/utils/unitConversion';

interface OpticalFoodSharePreviewProps {
  summary: FoodShareSummary;
}

export function OpticalFoodSharePreview({ summary }: OpticalFoodSharePreviewProps) {
  const { t } = useTranslation();
  const { intuitiveEatingMode, units } = useSettings();
  const { formatRoundedDecimal } = useFormatAppNumber();
  const { formatEnergyWithUnit } = useEnergyUnit();

  return (
    <View className="gap-4">
      <View className="gap-1">
        <Text className="text-xl font-bold text-text-primary">{summary.name}</Text>
        {summary.brand ? (
          <Text className="text-sm text-text-secondary">{summary.brand}</Text>
        ) : null}
      </View>

      <View className="gap-1">
        <Text className="text-xs text-text-tertiary">
          {t(
            summary.nutritionBasis === 'per_serving'
              ? 'opticalTransfer.share.foodPerServing'
              : 'opticalTransfer.share.foodPer100g'
          )}
        </Text>
        <Text
          className="text-sm font-semibold text-text-primary"
          style={intuitiveEatingMode ? blurFilter(4) : undefined}
        >
          {t('food.meals.manageMealData.caloriesMacrosFormat', {
            calories: formatEnergyWithUnit(intuitiveEatingMode ? 0 : summary.nutrients.calories),
            carbs: formatRoundedDecimal(intuitiveEatingMode ? 0 : summary.nutrients.carbs, 1),
            fat: formatRoundedDecimal(intuitiveEatingMode ? 0 : summary.nutrients.fat, 1),
            protein: formatRoundedDecimal(intuitiveEatingMode ? 0 : summary.nutrients.protein, 1),
          })}
        </Text>
      </View>

      {summary.portions.length > 0 ? (
        <View className="gap-2">
          {summary.portions.map((portion, index) => (
            <Text className="text-sm text-text-secondary" key={`${portion.name}-${index}`}>
              {portion.gramWeight === undefined
                ? portion.name
                : t('opticalTransfer.share.portionWithWeight', {
                    amount: formatRoundedDecimal(gramsToDisplay(portion.gramWeight, units), 1),
                    name: portion.name,
                    unit: getMassUnitLabel(units),
                  })}
            </Text>
          ))}
        </View>
      ) : null}

      {summary.hasImage ? (
        <Text className="text-sm text-text-secondary">{t('opticalTransfer.share.hasPhoto')}</Text>
      ) : null}
    </View>
  );
}
