import type { TrackedMeal, TrackMealIngredient } from '@/utils/coachNutritionTypes';

import { normalizeFoodName } from './foodName';

export type MealReviewItem = { name: string; grams: number; englishName?: string };

export type MealReview = {
  missingIngredients?: MealReviewItem[];
  corrections?: MealReviewItem[];
};

const round1 = (value: number): number => Math.round(value * 10) / 10;

const isUsable = (item: MealReviewItem | null | undefined): item is MealReviewItem =>
  Boolean(item) &&
  typeof item!.name === 'string' &&
  normalizeFoodName(item!.name).length > 0 &&
  typeof item!.grams === 'number' &&
  Number.isFinite(item!.grams) &&
  item!.grams > 0;

function scaled(ingredient: TrackMealIngredient, grams: number): TrackMealIngredient {
  if (ingredient.grams <= 0) {
    return { ...ingredient, grams };
  }

  const ratio = grams / ingredient.grams;

  return {
    ...ingredient,
    grams: round1(grams),
    kcal: round1(ingredient.kcal * ratio),
    protein: round1(ingredient.protein * ratio),
    carbs: round1(ingredient.carbs * ratio),
    fat: round1(ingredient.fat * ratio),
    ...(ingredient.fiber == null ? {} : { fiber: round1(ingredient.fiber * ratio) }),
  };
}

export function applyMealReview(
  meal: TrackedMeal,
  review: MealReview | null | undefined
): { meal: TrackedMeal; added: MealReviewItem[] } {
  const corrections = new Map<string, number>();
  for (const item of review?.corrections ?? []) {
    if (isUsable(item)) {
      corrections.set(normalizeFoodName(item.name), item.grams);
    }
  }

  const listed = new Set(meal.ingredients.map(({ name }) => normalizeFoodName(name)));
  const added: MealReviewItem[] = [];
  for (const item of review?.missingIngredients ?? []) {
    const key = isUsable(item) ? normalizeFoodName(item.name) : '';
    if (key && !listed.has(key)) {
      listed.add(key);
      const englishName = typeof item.englishName === 'string' ? item.englishName.trim() : '';
      added.push({
        name: item.name.trim(),
        grams: item.grams,
        ...(englishName ? { englishName } : {}),
      });
    }
  }

  return {
    meal: {
      ...meal,
      ingredients: meal.ingredients.map((ingredient) => {
        const grams = corrections.get(normalizeFoodName(ingredient.name));

        return grams == null ? ingredient : scaled(ingredient, grams);
      }),
    },
    added,
  };
}
