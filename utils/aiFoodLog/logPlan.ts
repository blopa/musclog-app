import type { MicrosData } from '@/database/models/Food';
import { plausibleMicrosPer100g } from '@/utils/aiMicros';
import type { TrackMealIngredient } from '@/utils/coachNutritionTypes';
import { CORE_MICRO_KEYS } from '@/utils/dietQuality/targets';
import { amountPer100g } from '@/utils/nutrientUnits';

import type { FoodLogFood } from './contract';

export type FoodLogIngredient = {
  name: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  grams: number;
  foodId?: string;
  microsPer100g?: MicrosData;
  hasOwnMacros: boolean;
};

const CORE_KEYS: ReadonlySet<string> = new Set(CORE_MICRO_KEYS);

function microsPer100g({
  nutrients,
  grams,
  fat = 0,
  carbs = 0,
  fiber = 0,
}: FoodLogFood): MicrosData | undefined {
  if (!nutrients) {
    return undefined;
  }

  const per100g = (amount: number) => amountPer100g(amount, grams);
  const hasVitaminsOrMinerals = CORE_MICRO_KEYS.some((key) => nutrients[key]);
  const stated = Object.entries(nutrients).flatMap(([key, amount]) =>
    amount === undefined || (CORE_KEYS.has(key) && !hasVitaminsOrMinerals)
      ? []
      : [[key, per100g(amount)]]
  );

  return plausibleMicrosPer100g(Object.fromEntries(stated), {
    fat: per100g(fat),
    carbs: per100g(carbs + fiber),
  });
}

function toIngredient(food: FoodLogFood): FoodLogIngredient {
  const micros = microsPer100g(food);

  return {
    name: food.name,
    kcal: food.calories ?? 0,
    protein: food.protein ?? 0,
    carbs: food.carbs ?? 0,
    fat: food.fat ?? 0,
    fiber: food.fiber ?? 0,
    grams: food.grams,
    ...(food.foodId ? { foodId: food.foodId } : {}),
    ...(micros ? { microsPer100g: micros } : {}),
    hasOwnMacros:
      food.calories !== undefined &&
      food.protein !== undefined &&
      food.carbs !== undefined &&
      food.fat !== undefined,
  };
}

export function toIngredients(foods: readonly FoodLogFood[]): FoodLogIngredient[] {
  return foods.map(toIngredient);
}

export function partitionResolved(ingredients: readonly FoodLogIngredient[]): {
  usable: FoodLogIngredient[];
  unresolved: FoodLogIngredient[];
} {
  const usable: FoodLogIngredient[] = [];
  const unresolved: FoodLogIngredient[] = [];
  for (const ingredient of ingredients) {
    if (ingredient.foodId || ingredient.hasOwnMacros) {
      usable.push(ingredient);
    } else {
      unresolved.push(ingredient);
    }
  }

  return { usable, unresolved };
}

export function toTrackMealIngredients(
  ingredients: readonly FoodLogIngredient[]
): TrackMealIngredient[] {
  return ingredients.map((ingredient) => ({
    name: ingredient.name,
    kcal: ingredient.kcal,
    protein: ingredient.protein,
    carbs: ingredient.carbs,
    fat: ingredient.fat,
    fiber: ingredient.fiber,
    grams: ingredient.grams,
    ...(ingredient.foodId ? { foodId: ingredient.foodId } : {}),
    ...(ingredient.microsPer100g ? { microsPer100g: ingredient.microsPer100g } : {}),
  }));
}
