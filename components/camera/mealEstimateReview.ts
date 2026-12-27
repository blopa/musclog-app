import type { TrackMealIngredient, TrackMealResponse } from '@/utils/coachNutritionTypes';
import { mealNameFromFoods } from '@/utils/mealNameFromFoods';
import { withTypedName } from '@/utils/mealReviewDishes';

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
  const foods = withTypedName(ingredients, typed);
  const dishNames = [...new Set(dishes.filter((dish): dish is string => Boolean(dish)))].join(', ');

  return {
    mealName: mealNameFromFoods(foods, typed || dishNames || mealType || fallback),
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
