import { roundToDecimalPlaces } from 'platework/src/utils/roundDecimal';

import type { MicrosData } from '@/database/models/Food';
import type { FoodLogIngredient } from '@/utils/aiFoodLog/logPlan';
import { digestibleCarbs, storedMealCarbs } from '@/utils/carbsConvention';
import type { VolumeEntry } from '@/utils/foodVolume';
import { inferCaloriesFromMacrosPer100g } from '@/utils/inferCaloriesFromMacros';
import type { MealPlanNutritionPer100g } from '@/utils/mealPlanContract';
import { amountPer100g } from '@/utils/nutrientUnits';

export type IngredientDraft<Origin> = {
  volume?: VolumeEntry;
  name: string;
  grams: number;
  nutritionPer100g: MealPlanNutritionPer100g;
  microsPer100g?: MicrosData;
  /** Null after a manual edit: never mutate or claim a catalogue match. */
  origin: Origin | null;
  sourceLabel: string;
};

export function portionNutrition(
  nutrition: MealPlanNutritionPer100g,
  grams: number
): MealPlanNutritionPer100g {
  const scale = (value: number) => (value * grams) / 100;
  return {
    calories: scale(nutrition.calories),
    protein: scale(nutrition.protein),
    carbs: scale(nutrition.carbs),
    fat: scale(nutrition.fat),
    fiber: scale(nutrition.fiber),
  };
}

export function foodLogBasis(ingredient: FoodLogIngredient): MealPlanNutritionPer100g {
  const scale = (value: number) => amountPer100g(value, ingredient.grams);
  return {
    calories: scale(ingredient.kcal),
    protein: scale(ingredient.protein),
    carbs: scale(storedMealCarbs(ingredient)),
    fat: scale(ingredient.fat),
    fiber: scale(ingredient.fiber),
  };
}

export function foodLogFromDraft(draft: IngredientDraft<{ foodId?: string }>): FoodLogIngredient {
  const { name, grams, origin } = draft;
  const n = portionNutrition(draft.nutritionPer100g, grams);
  const round = (value: number) => roundToDecimalPlaces(value);
  return {
    name,
    grams,
    kcal: round(n.calories),
    protein: round(n.protein),
    carbs: round(origin?.foodId ? n.carbs : digestibleCarbs(n.carbs, n.fiber)),
    fat: round(n.fat),
    fiber: round(n.fiber),
    hasOwnMacros: true,
    ...(draft.microsPer100g !== undefined ? { microsPer100g: draft.microsPer100g } : {}),
    ...(origin?.foodId ? { foodId: origin.foodId } : {}),
  };
}

/** Same 30% mismatch tolerance as the regular food details; include zero reported kcal. */
export function mismatchedMacroCalories(
  nutrition: MealPlanNutritionPer100g,
  micros?: MicrosData
): number | undefined {
  const { calories, protein, carbs, fat, fiber } = nutrition;
  const inferred = inferCaloriesFromMacrosPer100g(protein, carbs, fat, fiber, micros?.alcohol);
  return inferred > 0 && (calories < inferred * 0.7 || calories > inferred * 1.3)
    ? roundToDecimalPlaces(inferred, 2)
    : undefined;
}
