import type { EnergyUnit } from '@/constants/settings';
import { totalCarbsForFoodSource } from '@/utils/carbsConvention';
import { nutritionFieldStrings } from '@/utils/foodEditForm';
import type { FoodFields } from '@/utils/foodFormFields';
import { MILLIGRAMS_PER_GRAM } from '@/utils/gramUnits';
import type { LabelReading } from '@/utils/liveLabel';
import { amountPer100g } from '@/utils/per100g';

type LabelFieldsOptions = {
  includeFiberInCarbs: boolean;
  decimalSeparator: ',' | '.';
  energyUnit: EnergyUnit;
};

export function labelFoodFields(
  { values, checked, isPerServing }: LabelReading,
  { includeFiberInCarbs, decimalSeparator, energyUnit }: LabelFieldsOptions
): Partial<FoodFields> {
  const printed = checked ?? values;
  const grams = checked?.grams || 100;
  const per100g = (value: number | undefined): number | undefined =>
    value === undefined ? undefined : amountPer100g(value, grams);

  const kcal = per100g(printed.kcal);
  const protein = per100g(printed.protein);
  const fat = per100g(printed.fat);
  const fiber = per100g(printed.fiber);
  const printedCarbs = per100g(printed.carbs);
  const totalCarbs =
    printedCarbs === undefined
      ? undefined
      : totalCarbsForFoodSource('aiLabel', {
          carbs: printedCarbs,
          fiber: fiber ?? 0,
          energyReconciliation: {
            statedKcalPer100g: kcal ?? 0,
            protein: protein ?? 0,
            fat: fat ?? 0,
          },
        });

  const sodiumMg = per100g(checked?.sodiumMg);

  return {
    ...(isPerServing && { nutritionBasis: 'per_serving' as const }),
    ...nutritionFieldStrings(
      {
        calories: kcal,
        protein,
        carbs: totalCarbs,
        fat,
        fiber,
        micros: {
          saturatedFat: per100g(checked?.saturatedFat),
          sugar: per100g(checked?.sugar),
          sodium: sodiumMg === undefined ? undefined : sodiumMg / MILLIGRAMS_PER_GRAM,
        },
      },
      { includeFiberInCarbs, decimalSeparator, energyUnit, energyDecimals: 0 }
    ),
  };
}
