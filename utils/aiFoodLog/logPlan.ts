import type { MicrosData } from '@/database/models/Food';
import { storedMealCarbs } from '@/utils/carbsConvention';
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

export type FoodLogBatchIngredient = {
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  grams: number;
  foodId?: string;
  microsPer100g?: MicrosData;
};

export type FoodLogTotals = {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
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

export function sumIngredients(ingredients: readonly FoodLogIngredient[]): FoodLogTotals {
  return ingredients.reduce<FoodLogTotals>(
    (totals, ingredient) => ({
      kcal: totals.kcal + ingredient.kcal,
      protein: totals.protein + ingredient.protein,
      carbs: totals.carbs + storedMealCarbs(ingredient),
      fat: totals.fat + ingredient.fat,
      fiber: totals.fiber + ingredient.fiber,
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }
  );
}

export function toBatchIngredients(
  ingredients: readonly FoodLogIngredient[]
): FoodLogBatchIngredient[] {
  return ingredients.map((ingredient) => ({
    name: ingredient.name,
    calories: ingredient.kcal,
    protein: ingredient.protein,
    carbs: ingredient.carbs,
    fat: ingredient.fat,
    fiber: ingredient.fiber,
    grams: ingredient.grams,
    ...(ingredient.microsPer100g !== undefined ? { microsPer100g: ingredient.microsPer100g } : {}),
    ...(ingredient.foodId ? { foodId: ingredient.foodId } : {}),
  }));
}

export function canGroupFoods(count: number): boolean {
  return count >= 2;
}

export type FoodLogGrouping = { group: boolean; mealName: string };

export function defaultGrouping(foodCount: number, mealName?: string): FoodLogGrouping {
  return {
    group: canGroupFoods(foodCount) && Boolean(mealName),
    mealName: mealName ?? '',
  };
}

function nameFromFoods(foods: readonly { name: string }[]): string {
  const joined = foods.map((food) => food.name).join(', ');
  return Array.from(joined).length <= MEAL_NAME_MAX
    ? joined
    : `${truncateCodePoints(joined, MEAL_NAME_MAX - 1).trimEnd()}…`;
}

export function resolveGrouping(
  foods: readonly { name: string }[],
  { group, mealName }: FoodLogGrouping
): { grouped: false } | { grouped: true; loggedMealName: string } {
  if (!group || !canGroupFoods(foods.length)) {
    return { grouped: false };
  }

  const typed = truncateCodePoints(mealName.trim(), MEAL_NAME_MAX);
  return { grouped: true, loggedMealName: typed || nameFromFoods(foods) };
}
