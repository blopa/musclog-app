import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { MealReviewFoodSource } from '@/components/modals/MealReviewFoodList';
import { useSnackbar } from '@/context/SnackbarContext';
import { FoodAliasService } from '@/database/services/FoodAliasService';
import { useKeyedState } from '@/hooks/useKeyedState';
import { type StoredFoodSummary, useStoredFoods } from '@/hooks/useStoredFoods';
import { useSubModalState } from '@/hooks/useSubModalVisibility';
import type { UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import { ingredientFromPickedFood } from '@/services/pickedFoodIngredient';
import type { TrackMealIngredient } from '@/utils/coachAI';
import { handleError } from '@/utils/handleError';

export type MealReviewItem = {
  food: TrackMealIngredient;
  name: string;
  source: MealReviewFoodSource | null;
};

const REFUSED_PICKS = {
  perServing: 'food.estimateReview.perServing',
  noNutrition: 'food.estimateReview.noNutrition',
} as const;

function sourceOf(
  food: TrackMealIngredient,
  stored: StoredFoodSummary | undefined
): MealReviewFoodSource | null {
  if (!food.foodId) {
    return 'estimate';
  }

  if (!stored) {
    return null;
  }

  return stored.isAiGenerated ? 'savedEstimate' : 'yours';
}

type MealReviewFoodsOptions = {
  initialChangedRows?: readonly number[];
  onReplaced?: (foods: TrackMealIngredient[], changedRows: number[]) => void;
};

export function useMealReviewFoods(
  ingredients: TrackMealIngredient[] | undefined,
  visible: boolean,
  { initialChangedRows, onReplaced }: MealReviewFoodsOptions = {}
) {
  const { t } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const [foods, setFoods] = useKeyedState(() => ingredients ?? [], [ingredients]);
  const [changedRows, setChangedRows] = useKeyedState<ReadonlySet<number>>(
    () => new Set(initialChangedRows),
    [ingredients]
  );
  const [changingIndex, setChangingIndex] = useSubModalState<number | null>(visible, null);
  const [isReplacing, setIsReplacing] = useState(false);
  const storedFoods = useStoredFoods(foods);

  const items = useMemo<MealReviewItem[]>(
    () =>
      foods.map((food) => {
        const stored = food.foodId ? storedFoods.get(food.foodId) : undefined;

        return { food, name: stored?.name ?? food.name, source: sourceOf(food, stored) };
      }),
    [foods, storedFoods]
  );

  const startChange = useCallback((index: number) => setChangingIndex(index), [setChangingIndex]);
  const cancelChange = useCallback(() => setChangingIndex(null), [setChangingIndex]);

  const replace = useCallback(
    async (picked: UnifiedFoodResult) => {
      const index = changingIndex;
      setChangingIndex(null);
      if (index === null) {
        return;
      }

      setIsReplacing(true);
      try {
        const result = await ingredientFromPickedFood(foods[index], picked);
        if (result.ok) {
          const nextFoods = foods.map((food, position) =>
            position === index ? result.ingredient : food
          );
          const nextRows = new Set(changedRows).add(index);
          setFoods(nextFoods);
          setChangedRows(nextRows);
          onReplaced?.(nextFoods, [...nextRows]);
        } else {
          showSnackbar('error', t(REFUSED_PICKS[result.reason]));
        }
      } catch (error) {
        handleError(error, 'useMealReviewFoods.replace', { showSnackbar: false });
        showSnackbar('error', t('food.estimateReview.replaceFailed'));
      } finally {
        setIsReplacing(false);
      }
    },
    [
      changingIndex,
      setChangingIndex,
      foods,
      changedRows,
      setFoods,
      setChangedRows,
      onReplaced,
      showSnackbar,
      t,
    ]
  );

  const rememberChanged = useCallback(async () => {
    const picks = foods.flatMap(({ name, foodId }, index) =>
      changedRows.has(index) && foodId ? [{ name, foodId }] : []
    );
    if (picks.length === 0) {
      return;
    }

    try {
      await FoodAliasService.remember(picks);
    } catch (error) {
      handleError(error, 'useMealReviewFoods.rememberChanged', { showSnackbar: false });
    }
  }, [changedRows, foods]);

  return {
    foods,
    items,
    changingFood: changingIndex === null ? undefined : foods[changingIndex],
    isReplacing,
    startChange,
    cancelChange,
    replace,
    rememberChanged,
  };
}
