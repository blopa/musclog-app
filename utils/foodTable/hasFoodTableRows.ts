import type { TrackMealIngredient } from '@/utils/coachNutritionTypes';

export const tableFoodCodeOf = (food: TrackMealIngredient): number | undefined =>
  food.foodId || food.mealId ? undefined : food.tableFoodCode;

export const hasFoodTableRows = (foods: TrackMealIngredient[]): boolean =>
  foods.some((food) => tableFoodCodeOf(food) !== undefined);
