import { useCallback, useMemo, useState } from 'react';

import { useKeyedState } from '@/hooks/useKeyedState';
import {
  type MealReviewEdit,
  type MealReviewEditState,
  useMealReviewFoods,
} from '@/hooks/useMealReviewFoods';
import { storedMealCarbs } from '@/utils/carbsConvention';
import type { TrackMealIngredient } from '@/utils/coachNutritionTypes';
import { defaultMealType } from '@/utils/defaultMealType';
import { sanitizeVolumeEntry } from '@/utils/foodAmountEntry';
import { mealNameFromFoods } from '@/utils/mealNameFromFoods';
import type { MealType } from '@/utils/mealTypes';
import { nutritionRules } from '@/utils/rules/nutrition';
import { singleFoodOf, trackedMealTotals } from '@/utils/trackedMealTotals';

type MealReviewOptions = {
  ingredients: TrackMealIngredient[];
  mealName?: string;
  initialMealType?: MealType;
  initialTime?: Date;
  initialChangedRows?: number[];
  reviewEdit?: MealReviewEditState;
};

const withSanitizedVolume = (row: TrackMealIngredient): TrackMealIngredient =>
  row.volume ? { ...row, volume: sanitizeVolumeEntry(row.volume) } : row;

const clampPortionGrams = (grams: number): number =>
  Number.isFinite(grams)
    ? Math.min(
        nutritionRules.mealReview.maxPortionGrams,
        Math.max(nutritionRules.mealReview.minPortionGrams, grams)
      )
    : nutritionRules.mealReview.minPortionGrams;

export const usesFoodTable = (foods: TrackMealIngredient[]): boolean =>
  foods.some((food) => food.tableFoodCode !== undefined && !food.foodId && !food.mealId);

export function useMealReview({
  ingredients,
  mealName: givenName,
  initialMealType,
  initialTime,
  initialChangedRows,
  reviewEdit,
}: MealReviewOptions) {
  const [mealType, setMealType] = useState<MealType>(() => initialMealType ?? defaultMealType());
  const [time, setTime] = useState<Date>(() => initialTime ?? new Date());
  const [localEdit, setLocalEdit] = useKeyedState<MealReviewEdit>(
    () => ({ changedRows: initialChangedRows }),
    [ingredients]
  );
  const onLocalEdit = useCallback(
    (patch: MealReviewEdit) => setLocalEdit((current) => ({ ...current, ...patch })),
    [setLocalEdit]
  );
  const localReviewEdit = useMemo(
    () => ({ edit: localEdit, onEdit: onLocalEdit }),
    [localEdit, onLocalEdit]
  );
  const { edit, onEdit } = reviewEdit ?? localReviewEdit;

  const { foods, items, ...review } = useMealReviewFoods({
    ingredients,
    edit,
    onEdit,
    mealType,
  });

  const { grams: totalGrams, ...totals } = trackedMealTotals(foods);
  const hasDishCards = review.dishes.length > 1;
  const portionGrams = edit.portionGrams ?? totalGrams;

  const rows = items.map(({ name, source, food }) => ({
    name,
    kcal: food.kcal,
    protein: food.protein,
    carbs: storedMealCarbs(food),
    fat: food.fat,
    grams: food.grams,
    source,
  }));
  const singleItem = singleFoodOf(items);
  const single = singleItem
    ? {
        name: singleItem.name,
        source: singleItem.source,
        volume: singleItem.food.volume,
        record: singleItem.record,
      }
    : undefined;

  return {
    ...review,
    mealName: mealNameFromFoods(items, givenName),
    rows,
    totals,
    hasDishCards,
    usesFoodTable: usesFoodTable(foods),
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
