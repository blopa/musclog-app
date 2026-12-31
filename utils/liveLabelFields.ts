import { roundToDecimalPlaces } from 'platework/src/utils/roundDecimal';

import { createEmptyMicronutrientFormStrings } from '@/components/MicronutrientsExpandableSection';
import { digestibleCarbs, totalCarbsForFoodSource } from '@/utils/carbsConvention';
import type { FoodFields } from '@/utils/foodFormFields';
import { MILLIGRAMS_PER_GRAM } from '@/utils/gramUnits';
import type { LabelReading } from '@/utils/liveLabel';
import { microFromGrams } from '@/utils/nutrientUnits';
import { amountPer100g } from '@/utils/per100g';

type LabelFieldsOptions = {
  includeFiberInCarbs: boolean;
  decimalSeparator: ',' | '.';
  energyToDisplay: (kcal: number) => number;
};

export function labelFoodFields(
  { values, checked, isPerServing }: LabelReading,
  { includeFiberInCarbs, decimalSeparator, energyToDisplay }: LabelFieldsOptions
): Partial<FoodFields> {
  const printed = checked ?? values;
  const grams = checked?.grams || 100;
  const per100g = (value: number | undefined): number | undefined =>
    value === undefined ? undefined : amountPer100g(value, grams);
  const text = (value: number | undefined, places = 2): string =>
    value === undefined
      ? ''
      : String(roundToDecimalPlaces(value, places)).replace('.', decimalSeparator);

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
  const carbs =
    totalCarbs === undefined || includeFiberInCarbs
      ? totalCarbs
      : digestibleCarbs(totalCarbs, fiber ?? 0);

  const sodiumMg = per100g(checked?.sodiumMg);
  const micros = {
    saturatedFat: per100g(checked?.saturatedFat),
    sugar: per100g(checked?.sugar),
    sodium: sodiumMg === undefined ? undefined : sodiumMg / MILLIGRAMS_PER_GRAM,
  };
  const micronutrients = createEmptyMicronutrientFormStrings();
  for (const key of ['saturatedFat', 'sugar', 'sodium'] as const) {
    const grams = micros[key];
    micronutrients[key] = text(grams === undefined ? undefined : microFromGrams(key, grams));
  }

  return {
    ...(isPerServing && { nutritionBasis: 'per_serving' as const }),
    calories: text(kcal === undefined ? undefined : energyToDisplay(kcal), 0),
    protein: text(protein),
    carbs: text(carbs),
    fat: text(fat),
    fiber: text(fiber),
    micronutrients,
  };
}
