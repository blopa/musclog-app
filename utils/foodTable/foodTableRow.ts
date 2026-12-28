import { digestibleCarbs } from '@/utils/carbsConvention';
import type { TrackMealIngredient } from '@/utils/coachNutritionTypes';
import { matchNameOf } from '@/utils/localFoodPhoto';
import { roundToDecimalPlaces } from '@/utils/roundDecimal';

import { findFoodInTable } from './cnfFoodTable';

export function foodTableRow(ingredient: {
  name: string;
  grams: number;
  englishName?: string;
}): TrackMealIngredient | null {
  const { name, grams } = ingredient;
  const food = grams > 0 ? findFoodInTable(matchNameOf(ingredient)) : null;
  if (!food) {
    return null;
  }

  const { kcal, protein, carbs, fat, fiber } = food.per100g;
  const forPortion = (per100g: number) => roundToDecimalPlaces((per100g * grams) / 100);

  return {
    name,
    grams,
    kcal: forPortion(kcal),
    protein: forPortion(protein),
    carbs: forPortion(digestibleCarbs(carbs, fiber)),
    fat: forPortion(fat),
    fiber: forPortion(fiber),
    microsPer100g: food.microsPer100g,
    tableFoodCode: food.code,
  };
}
