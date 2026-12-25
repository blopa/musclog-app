import type { TrackMealIngredient, TrackMealResponse } from '@/utils/coachAI';
import { withTypedName } from '@/utils/mealReviewDishes';
import { singleFoodOf } from '@/utils/trackedMealTotals';

export type MealEstimateReview = {
  mealName: string;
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
    mealName: single ? foods[0].name : typed || dishNames || mealType || fallback,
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
