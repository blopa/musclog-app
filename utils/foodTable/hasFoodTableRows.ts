import type { TrackMealIngredient } from '@/utils/coachNutritionTypes';

export const hasFoodTableRows = (foods: TrackMealIngredient[]): boolean =>
  foods.some((food) => food.tableFoodCode !== undefined && !food.foodId && !food.mealId);
