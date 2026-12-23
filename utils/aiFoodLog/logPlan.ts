import type { MicrosData } from '@/database/models/Food';
import type { TrackMealIngredient } from '@/utils/coachAI';
import { truncateCodePoints } from '@/utils/truncateCodePoints';

import { type FoodLogFood, MEAL_NAME_MAX } from './contract';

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

export function toIngredients(foods: readonly FoodLogFood[]): FoodLogIngredient[] {
  return foods.map((food) => ({
    name: food.name,
    kcal: food.calories ?? 0,
    protein: food.protein ?? 0,
    carbs: food.carbs ?? 0,
    fat: food.fat ?? 0,
    fiber: food.fiber ?? 0,
    grams: food.grams,
    ...(food.foodId ? { foodId: food.foodId } : {}),
    hasOwnMacros:
      food.calories !== undefined &&
      food.protein !== undefined &&
      food.carbs !== undefined &&
      food.fat !== undefined,
  }));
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
  }));
}

export function mealNameFromFoods(
  foods: readonly { name: string }[],
  mealName?: string
): string | undefined {
  if (mealName) {
    return mealName;
  }

  if (foods.length < 2) {
    return undefined;
  }

  const joined = foods.map((food) => food.name).join(', ');
  return Array.from(joined).length <= MEAL_NAME_MAX
    ? joined
    : `${truncateCodePoints(joined, MEAL_NAME_MAX - 1).trimEnd()}…`;
}
