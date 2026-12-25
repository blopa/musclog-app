import { useState } from 'react';

import { FoodService } from '@/database/services/FoodService';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { type MealReviewEditState, useMealReviewFoods } from '@/hooks/useMealReviewFoods';
import { storedMealCarbs } from '@/utils/carbsConvention';
import type { TrackMealIngredient } from '@/utils/coachAI';
import { defaultMealType } from '@/utils/defaultMealType';
import { sanitizeVolumeEntry } from '@/utils/foodAmountEntry';
import { mealNameFromFoods } from '@/utils/mealNameFromFoods';
import { withMealGrams } from '@/utils/mealReviewDishes';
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
  const review = useMealReviewFoods({
    ingredients,
    edit,
    onEdit,
    mealType,
  });
  const { foods, items, dishes, startEdit } = review;

  const totals = trackedMealTotals(foods);
  const totalGrams = Math.max(totals.grams, 1);
  const hasDishCards = dishes.length > 1;
  const portionGrams = hasDishCards ? totalGrams : (edit.portionGrams ?? totalGrams);
  const portionScale = portionGrams / totalGrams;

  const rows = items.map(({ food, name, source }) => ({
    name,
    kcal: food.kcal * portionScale,
    protein: food.protein * portionScale,
    carbs: storedMealCarbs(food) * portionScale,
    fat: food.fat * portionScale,
    grams: food.grams * portionScale,
    source,
  }));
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
    totals: {
      calories: totals.calories * portionScale,
      protein: totals.protein * portionScale,
      carbs: totals.carbs * portionScale,
      fat: totals.fat * portionScale,
    },
    hasDishCards,
    single,
    portionGrams,
    setPortionGrams: (grams: number) => onEdit({ portionGrams: clampPortionGrams(grams) }),
    startRowEdit: (index: number) => startEdit(index, hasDishCards ? undefined : portionGrams),
    mealType,
    setMealType,
    time,
    setTime,
    changedRows: edit.changedRows,
    hasFoodEdits: edit.ingredients !== undefined || edit.portionGrams !== undefined,
    hasAmount: hasDishCards || portionGrams > 0,
    reviewedIngredients: () =>
      (hasDishCards ? foods : withMealGrams(foods, clampPortionGrams(portionGrams))).map(
        withSanitizedVolume
      ),
  };
}

export type MealReviewController = ReturnType<typeof useMealReview>;
