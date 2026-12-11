import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { FoodAmountInput } from '@/components/nutrition/FoodAmountInput';
import { SelectableResultCard } from '@/components/nutrition/mealPicker/SelectableResultCard';
import type Food from '@/database/models/Food';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { blurFilter } from '@/utils/blurFilter';
import type { FoodAmountValue } from '@/utils/foodAmountEntry';

type FoodResultCardProps = {
  food: Food;
  isSelected: boolean;
  value: FoodAmountValue;
  onToggle: () => void;
  onValueChange: (value: FoodAmountValue) => void;
};

export function FoodResultCard({
  food,
  isSelected,
  value,
  onToggle,
  onValueChange,
}: FoodResultCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { formatRoundedDecimal } = useFormatAppNumber();
  const { intuitiveEatingMode } = useSettings();
  const { toDisplay, unitLabel } = useEnergyUnit();
  const isPerServing = food.resolvedNutritionBasis === 'per_serving';
  const amount = value.amount;
  const nutrients = isPerServing
    ? food.getNutrientsForServingCount(amount)
    : food.getNutrientsForAmount(amount);
  const calories = formatRoundedDecimal(toDisplay(nutrients.calories), 2);

  const foodName = food.name ?? t('food.unknownFood');
  const calorieLabel = intuitiveEatingMode
    ? `0 ${unitLabel}`
    : `${isSelected ? calories : formatRoundedDecimal(toDisplay(food.calories), 2)} ${unitLabel}`;

  return (
    <SelectableResultCard
      isSelected={isSelected}
      onToggle={onToggle}
      accessibilityLabel={foodName}
      expanded={
        <FoodAmountInput
          label={t('food.addFoodItemToMeal.amount')}
          foodName={foodName}
          basis={isPerServing ? 'per_serving' : 'per_100g'}
          value={value}
          foodGramsPerMl={food.gramsPerMl}
          onChange={onValueChange}
        />
      }
    >
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: theme.spacing.gap.sm,
        }}
      >
        <Text
          style={{
            fontSize: theme.typography.fontSize.base,
            fontWeight: isSelected
              ? theme.typography.fontWeight.bold
              : theme.typography.fontWeight.medium,
            color: theme.colors.text.primary,
            flex: 1,
          }}
        >
          {food.name}
        </Text>
        <View
          style={{
            backgroundColor: isSelected
              ? theme.colors.accent.primary10
              : theme.colors.background.ink5,
            paddingHorizontal: theme.spacing.padding.sm,
            paddingVertical: theme.spacing.padding.xs,
            borderRadius: theme.borderRadius.md,
          }}
        >
          <Text
            style={[
              {
                fontSize: theme.typography.fontSize.xs,
                fontWeight: theme.typography.fontWeight.bold,
                color: isSelected ? theme.colors.accent.primary : theme.colors.text.secondary,
              },
              intuitiveEatingMode ? blurFilter(4) : undefined,
            ]}
          >
            {calorieLabel}
          </Text>
        </View>
      </View>

      <Text
        style={{
          fontSize: theme.typography.fontSize.xs,
          color: theme.colors.text.primary,
          marginTop: theme.size.xs,
        }}
      >
        {food.brand
          ? t('common.joinBullet', {
              first: food.brand,
              second: isPerServing ? t('food.foodDetails.perServing') : t('food.portions.100g'),
            })
          : isPerServing
            ? t('food.foodDetails.perServing')
            : t('food.portions.100g')}
      </Text>

      <View
        style={{
          flexDirection: 'row',
          gap: theme.spacing.gap.sm,
          marginTop: theme.spacing.gap.sm,
          opacity: isSelected ? 1 : theme.colors.opacity.strong,
        }}
      >
        <Text
          style={[
            {
              fontSize: theme.typography.fontSize.xs,
              color: theme.colors.text.primary,
              fontWeight: theme.typography.fontWeight.medium,
            },
            intuitiveEatingMode ? blurFilter(4) : undefined,
          ]}
        >
          {t('foodSearch.macroProtein', {
            value: intuitiveEatingMode ? '0' : formatRoundedDecimal(nutrients.protein, 2),
          })}
        </Text>
        <Text
          style={[
            {
              fontSize: theme.typography.fontSize.xs,
              color: theme.colors.text.primary,
              fontWeight: theme.typography.fontWeight.medium,
            },
            intuitiveEatingMode ? blurFilter(4) : undefined,
          ]}
        >
          {t('foodSearch.macroCarbs', {
            value: intuitiveEatingMode ? '0' : formatRoundedDecimal(nutrients.carbs, 2),
          })}
        </Text>
        <Text
          style={[
            {
              fontSize: theme.typography.fontSize.xs,
              color: theme.colors.text.primary,
              fontWeight: theme.typography.fontWeight.medium,
            },
            intuitiveEatingMode ? blurFilter(4) : undefined,
          ]}
        >
          {t('foodSearch.macroFat', {
            value: intuitiveEatingMode ? '0' : formatRoundedDecimal(nutrients.fat, 2),
          })}
        </Text>
      </View>
    </SelectableResultCard>
  );
}
