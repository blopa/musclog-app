import type { TrackMealIngredient, TrackMealResponse } from '@/utils/coachAI';
import { trackedMealTotals } from '@/utils/trackedMealTotals';

export type MealEstimateReview = {
  meal: ReturnType<typeof trackedMealTotals> & { name: string; type: string };
  ingredients: TrackMealIngredient[];
};

type Names = {
  name?: string;
  fallback: string;
};

export function mealEstimateReview(
  result: TrackMealResponse | null,
  { name, fallback }: Names
): MealEstimateReview | null {
  const ingredients = result?.meals.flatMap((meal) => meal.ingredients) ?? [];
  if (!result || ingredients.length === 0) {
    return null;
  }

  const typed = name?.trim();
  const single = ingredients.length === 1 ? ingredients[0] : undefined;
  const foods = single && typed && !single.foodId ? [{ ...single, name: typed }] : ingredients;

  return {
    meal: {
      ...trackedMealTotals(foods),
      name: single
        ? foods[0].name
        : typed || result.meals[0]?.mealName || result.meals[0]?.mealType || fallback,
      type: fallback,
    },
    ingredients: foods,
  };
}
