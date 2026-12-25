import { BookOpen } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { SelectableResultCard } from '@/components/nutrition/mealPicker/SelectableResultCard';
import { RecipeAmountInput } from '@/components/nutrition/RecipeAmountInput';
import type Meal from '@/database/models/Meal';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useIntakeMask } from '@/hooks/useIntakeMask';
import { useTheme } from '@/hooks/useTheme';

export type RecipeOption = {
  meal: Meal;
  referenceGrams: number;
  calories: number;
};

type RecipeResultCardProps = {
  option: RecipeOption;
  isSelected: boolean;
  amountGrams: number;
  onToggle: () => void;
  onAmountChange: (grams: number) => void;
};

export function RecipeResultCard({
  option,
  isSelected,
  amountGrams,
  onToggle,
  onAmountChange,
}: RecipeResultCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { formatRoundedDecimal } = useFormatAppNumber();
  const intake = useIntakeMask();
  const { toDisplay, unitLabel } = useEnergyUnit();
  const scale = option.referenceGrams > 0 ? amountGrams / option.referenceGrams : 0;
  const calories = formatRoundedDecimal(toDisplay(option.calories * scale), 2);

  return (
    <SelectableResultCard
      isSelected={isSelected}
      onToggle={onToggle}
      testID={`recipe-card-${option.meal.id}`}
      accessibilityRole="checkbox"
      accessibilityLabel={option.meal.name}
      expanded={
        <RecipeAmountInput
          label={t('food.addFoodItemToMeal.amount')}
          basis={option.meal.resolvedNutritionBasis}
          referenceGrams={option.referenceGrams}
          recipeServingsCount={option.meal.recipeServingsCount ?? 1}
          amountGrams={amountGrams}
          onChange={onAmountChange}
        />
      }
    >
      <Text
        style={{
          fontSize: theme.typography.fontSize.base,
          fontWeight: isSelected
            ? theme.typography.fontWeight.bold
            : theme.typography.fontWeight.medium,
          color: theme.colors.text.primary,
        }}
      >
        {option.meal.name}
      </Text>
      <View className="mt-1 flex-row flex-wrap items-center gap-2">
        <BookOpen size={theme.iconSize.sm} color={theme.colors.text.secondary} />
        <Text
          style={[
            { fontSize: theme.typography.fontSize.xs, color: theme.colors.text.secondary },
            intake.blur(4),
          ]}
        >
          {t('common.joinDot', {
            first: t('food.recipe.tag'),
            second: `${intake.mask(calories, '0')} ${unitLabel}`,
          })}
        </Text>
      </View>
    </SelectableResultCard>
  );
}
