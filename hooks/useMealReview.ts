import { useState } from 'react';

import { FoodService } from '@/database/services/FoodService';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { type MealReviewEditState, useMealReviewFoods } from '@/hooks/useMealReviewFoods';
import { storedMealCarbs } from '@/utils/carbsConvention';
import type { TrackMealIngredient } from '@/utils/coachAI';
import { defaultMealType } from '@/utils/defaultMealType';
import { sanitizeVolumeEntry } from '@/utils/foodAmountEntry';
import { mealNameFromFoods } from '@/utils/mealNameFromFoods';
import type { MealType } from '@/utils/mealTypes';
import { singleFoodOf, trackedMealTotals } from '@/utils/trackedMealTotals';

type MealReviewOptions = {
  ingredients: TrackMealIngredient[];
  mealName?: string;
  initialMealType?: MealType;
  initialTime?: Date;
  reviewEdit: MealReviewEditState;
};

const MIN_PORTION_G = 1;
const MAX_PORTION_G = 9999;

const withSanitizedVolume = (row: TrackMealIngredient): TrackMealIngredient =>
  row.volume ? { ...row, volume: sanitizeVolumeEntry(row.volume) } : row;

const withoutAmount = (food: TrackMealIngredient): TrackMealIngredient => ({
  ...food,
  grams: 0,
  kcal: 0,
  protein: 0,
  carbs: 0,
  fat: 0,
  fiber: 0,
});

const clampPortionGrams = (grams: number): number =>
  Number.isFinite(grams) ? Math.min(MAX_PORTION_G, Math.max(MIN_PORTION_G, grams)) : MIN_PORTION_G;

export function useMealReview({
  ingredients,
  mealName: givenName,
  initialMealType,
  initialTime,
  reviewEdit: { edit, onEdit },
}: MealReviewOptions) {
  const [mealType, setMealType] = useState<MealType>(() => initialMealType ?? defaultMealType());
  const [time, setTime] = useState<Date>(() => initialTime ?? new Date());
  const { foods, items, ...review } = useMealReviewFoods({
    ingredients,
    edit,
    onEdit,
    mealType,
  });

  const shownFoods = edit.portionGrams === 0 ? foods.map(withoutAmount) : foods;
  const { grams: totalGrams, ...totals } = trackedMealTotals(shownFoods);
  const hasDishCards = review.dishes.length > 1;
  const portionGrams = edit.portionGrams ?? Math.max(totalGrams, 1);

  const rows = items.map(({ name, source }, index) => {
    const food = shownFoods[index];

    return {
      name,
      kcal: food.kcal,
      protein: food.protein,
      carbs: storedMealCarbs(food),
      fat: food.fat,
      grams: food.grams,
      source,
    };
  });
  const singleFood = singleFoodOf(rows);
  const singleIngredient = singleFoodOf(foods);
  const { value: singleFoodRecord } = useKeyedAsync(
    !singleIngredient?.mealId ? (singleIngredient?.foodId ?? null) : null,
    async (id) => (await FoodService.getLiveFoodsByIds([id])).get(id),
    undefined,
    { scope: 'useMealReview.singleFood' }
  );
  const single =
    singleFood && singleIngredient
      ? {
          name: singleFood.name,
          source: singleFood.source,
          volume: singleIngredient.volume,
          record: singleFoodRecord,
        }
      : undefined;

  return {
    ...review,
    mealName: mealNameFromFoods(items, givenName),
    rows,
    totals,
    hasDishCards,
    single,
    portionGrams,
    setPortionGrams: (grams: number) => onEdit({ portionGrams: clampPortionGrams(grams) }),
    mealType,
    setMealType,
    time,
    setTime,
    changedRows: edit.changedRows,
    hasFoodEdits: edit.ingredients !== undefined || edit.portionGrams !== undefined,
    hasAmount: hasDishCards || portionGrams > 0,
    reviewedIngredients: () => foods.map(withSanitizedVolume),
  };
}

export type MealReviewController = ReturnType<typeof useMealReview>;
