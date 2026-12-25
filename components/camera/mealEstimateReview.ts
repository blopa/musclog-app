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

type ReviewFromIngredientsOptions = Names & {
  dishes?: readonly (string | undefined)[];
  mealType?: string;
};

export function withTypedName(
  ingredients: readonly TrackMealIngredient[],
  name: string | undefined
): TrackMealIngredient[] {
  const typed = name?.trim();
  const single = singleFoodOf(ingredients);
  const oneDish = new Set(ingredients.map((row) => row.item?.index)).size === 1;

  return ingredients.map((row) => {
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
}

export function mealEstimateReviewFromIngredients(
  ingredients: readonly TrackMealIngredient[],
  { name, dishes = [], mealType, fallback }: ReviewFromIngredientsOptions
): MealEstimateReview | null {
  if (ingredients.length === 0) {
    return null;
  }

  const typed = name?.trim();
  const single = singleFoodOf(ingredients);
  const foods = withTypedName(ingredients, typed);
  const dishNames = [...new Set(dishes.filter((dish): dish is string => Boolean(dish)))].join(', ');

  return {
    meal: {
      ...trackedMealTotals(foods),
      name: single ? foods[0].name : typed || dishNames || mealType || fallback,
      type: fallback,
    },
    ingredients: foods,
  };
}

export function mealEstimateReview(
  result: TrackMealResponse | null,
  { name, fallback }: Names
): MealEstimateReview | null {
  if (!result) {
    return null;
  }

  return mealEstimateReviewFromIngredients(
    result.meals.flatMap((meal) => meal.ingredients),
    {
      name,
      dishes: result.meals.map((meal) => meal.mealName),
      mealType: result.meals[0]?.mealType,
      fallback,
    }
  );
}
