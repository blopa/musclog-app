import type { TFunction } from 'i18next';

import type { MealShareReview } from '@/utils/share/mealShareReview';

export function mealShareFood(
  review: MealShareReview,
  t: TFunction,
  formatMass: (grams: number) => string
) {
  const count = t('meals.generateAI.foodCount', { count: review.rows.length });
  const knownGrams = review.rows.every((row) => row.grams !== undefined);
  const totalGrams = review.rows.reduce((sum, row) => sum + (row.grams ?? 0), 0);

  return {
    name: review.name,
    category: knownGrams
      ? t('common.joinDot', { first: count, second: formatMass(totalGrams) })
      : count,
    calories: review.totals.calories,
    protein: review.totals.protein,
    carbs: review.totals.carbs,
    fat: review.totals.fat,
  };
}
