import type { TrackMealIngredient, TrackMealResponse } from '@/utils/coachAI';
import { singleFoodOf, trackedMealTotals } from '@/utils/trackedMealTotals';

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
  const single = singleFoodOf(ingredients);
  const oneDish = new Set(ingredients.map((row) => row.item?.index)).size === 1;
  const foods = ingredients.map((row) => {
    if (!typed || row.mealId) {
      return row;
    }

    if (single) {
      return row.foodId
        ? row
        : { ...row, name: typed, ...(row.item ? { item: { ...row.item, name: typed } } : {}) };
    }

    return oneDish && row.item ? { ...row, item: { ...row.item, name: typed } } : row;
  });
  const dishes = [...new Set(result.meals.flatMap((meal) => meal.mealName || []))].join(', ');

  return {
    meal: {
      ...trackedMealTotals(foods),
      name: single ? foods[0].name : typed || dishes || result.meals[0]?.mealType || fallback,
      type: fallback,
    },
    ingredients: foods,
  };
}
