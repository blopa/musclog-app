import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { MealReviewEdit } from '@/components/modals/LogMealModal';
import type { MealReviewFoodSource } from '@/components/modals/MealReviewFoodList';
import { useSnackbar } from '@/context/SnackbarContext';
import { FoodAliasService } from '@/database/services/FoodAliasService';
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

const NO_FOODS: TrackMealIngredient[] = [];

type MealReviewFoodsOptions = {
  ingredients: TrackMealIngredient[] | undefined;
  edit: MealReviewEdit;
  onEdit: (patch: MealReviewEdit) => void;
  visible: boolean;
};

export function useMealReviewFoods({ ingredients, edit, onEdit, visible }: MealReviewFoodsOptions) {
  const { t } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const foods = edit.ingredients ?? ingredients ?? NO_FOODS;
  const changedRows = useMemo(() => new Set(edit.changedRows), [edit.changedRows]);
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
          onEdit({
            ingredients: foods.map((food, position) =>
              position === index ? result.ingredient : food
            ),
            changedRows: [...new Set(changedRows).add(index)],
          });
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
    [changingIndex, setChangingIndex, foods, changedRows, onEdit, showSnackbar, t]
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
