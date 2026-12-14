import type Meal from '@/database/models/Meal';

type Portion = Pick<Meal, 'resolvedNutritionBasis' | 'recipeServingsCount' | 'servingGrams'>;

export function defaultMealPortion(
  meal: Portion & Pick<Meal, 'preparedWeightGrams'>,
  rawGrams: number
): { totalGrams: number; amount: number } {
  const totalGrams = Math.round(meal.preparedWeightGrams ?? rawGrams);
  return { totalGrams, amount: defaultMealAmount(meal, totalGrams) };
}

export function defaultMealAmount(meal: Portion, totalGrams: number): number {
  if (meal.resolvedNutritionBasis !== 'per_recipe') {
    return 1;
  }

  return totalGrams > 0 ? totalGrams : 100;
}

export function computeMealScaleFactor(
  meal: Portion | null | undefined,
  mealAmountGrams: number,
  totalMealGrams: number
): number {
  if (!meal) {
    return 1;
  }

  const clamped = Math.max(0.01, mealAmountGrams);

  if (meal.resolvedNutritionBasis === 'per_serving') {
    return clamped / Math.max(1, meal.recipeServingsCount ?? 1);
  }

  if (meal.resolvedNutritionBasis === 'per_gram') {
    return totalMealGrams > 0
      ? (clamped * Math.max(1, meal.servingGrams ?? 1)) / totalMealGrams
      : 1;
  }

  return totalMealGrams > 0 ? Math.max(1, mealAmountGrams) / totalMealGrams : 1;
}
