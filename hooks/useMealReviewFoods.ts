import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { MealReviewEdit } from '@/components/modals/LogMealModal';
import type { MealReviewFoodSource } from '@/components/modals/MealReviewFoodList';
import { useSnackbar } from '@/context/SnackbarContext';
import type Meal from '@/database/models/Meal';
import { type FoodAliasPick, FoodAliasService } from '@/database/services/FoodAliasService';
import { type StoredFoodSummary, useStoredFoods } from '@/hooks/useStoredFoods';
import { useSubModalState } from '@/hooks/useSubModalVisibility';
import type { UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import { ingredientFromPickedFood } from '@/services/pickedFoodIngredient';
import { savedRow } from '@/services/savedItemMatch';
import type { TrackMealIngredient } from '@/utils/coachAI';
import { handleError } from '@/utils/handleError';
import {
  dishGrams,
  groupDishes,
  wholeDishAt,
  withDishGrams,
  withRowsReplaced,
} from '@/utils/mealReviewDishes';

export type MealReviewItem = {
  food: TrackMealIngredient;
  name: string;
  source: MealReviewFoodSource | null;
};

type MealReviewPick = { food: UnifiedFoodResult } | { meal: Meal };

const REFUSED_PICKS = {
  perServing: 'food.estimateReview.perServing',
  noNutrition: 'food.estimateReview.noNutrition',
  mealUnusable: 'food.estimateReview.mealUnusable',
} as const;

function sourceOf(
  food: TrackMealIngredient,
  stored: StoredFoodSummary | undefined
): MealReviewFoodSource | null {
  if (food.mealId) {
    return 'savedMeal';
  }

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
  const dishes = useMemo(() => groupDishes(foods), [foods]);
  const [changing, setChanging] = useSubModalState<number[] | null>(visible, null);
  const [isReplacing, setIsReplacing] = useState(false);
  const storedFoods = useStoredFoods(foods);

  const items = useMemo<MealReviewItem[]>(
    () =>
      foods.map((food) => {
        const id = food.mealId ?? food.foodId;
        const stored = id ? storedFoods.get(id) : undefined;

        return { food, name: stored?.name ?? food.name, source: sourceOf(food, stored) };
      }),
    [foods, storedFoods]
  );

  const changingDish = changing ? wholeDishAt(foods, changing) : undefined;
  const changingName = changing ? (changingDish?.tag?.name ?? foods[changing[0]]?.name) : undefined;

  const startChange = useCallback((positions: number[]) => setChanging(positions), [setChanging]);
  const cancelChange = useCallback(() => setChanging(null), [setChanging]);

  const replace = useCallback(
    async (pick: MealReviewPick) => {
      const positions = changing;
      setChanging(null);
      if (positions === null) {
        return;
      }

      const dish = wholeDishAt(foods, positions);
      const tag = foods[positions[0]].item;
      const override = dish && dishes.length === 1 ? edit.portionGrams : undefined;
      const grams = override ?? dishGrams(foods, positions);
      const keepsGrams = !dish?.tag || dish.tag.said || override !== undefined;
      const keptTag = tag && dish && override !== undefined ? { ...tag, said: true } : tag;

      setIsReplacing(true);
      try {
        let replacement: TrackMealIngredient | null;
        if ('meal' in pick) {
          replacement = await savedRow(
            { kind: 'meal', id: pick.meal.id },
            keepsGrams ? grams : undefined,
            keptTag
          );
          if (!replacement) {
            showSnackbar('error', t(REFUSED_PICKS.mealUnusable));

            return;
          }
        } else {
          const base: TrackMealIngredient =
            positions.length > 1
              ? {
                  name: keptTag?.name ?? foods[positions[0]].name,
                  grams,
                  kcal: 0,
                  protein: 0,
                  carbs: 0,
                  fat: 0,
                  fiber: 0,
                }
              : { ...foods[positions[0]], grams, mealId: undefined };
          const result = await ingredientFromPickedFood({ ...base, item: keptTag }, pick.food);
          if (!result.ok) {
            showSnackbar('error', t(REFUSED_PICKS[result.reason]));

            return;
          }

          replacement = result.ingredient;
          const { foodId } = replacement;
          if (!keepsGrams && foodId) {
            replacement =
              (await savedRow({ kind: 'food', id: foodId }, undefined, keptTag)) ?? replacement;
          }
        }

        onEdit({
          ...withRowsReplaced(foods, changedRows, positions, replacement),
          ...(dish && dishes.length === 1 ? { portionGrams: undefined } : {}),
        });
      } catch (error) {
        handleError(error, 'useMealReviewFoods.replace', { showSnackbar: false });
        showSnackbar('error', t('food.estimateReview.replaceFailed'));
      } finally {
        setIsReplacing(false);
      }
    },
    [changing, setChanging, foods, dishes, edit.portionGrams, changedRows, onEdit, showSnackbar, t]
  );

  const setGrams = useCallback(
    (positions: number[], grams: number) =>
      onEdit({ ingredients: withDishGrams(foods, positions, grams) }),
    [foods, onEdit]
  );

  const rememberChanged = useCallback(async () => {
    const picks = dishes.flatMap(({ positions }) =>
      positions.flatMap((position): FoodAliasPick[] => {
        const { name, item, foodId, mealId } = foods[position];
        if (!changedRows.has(position) || !(foodId || mealId)) {
          return [];
        }

        const said = positions.length === 1 && item ? item.name : name;

        return [mealId ? { name: said, mealId } : { name: said, foodId: foodId! }];
      })
    );
    if (picks.length === 0) {
      return;
    }

    try {
      await FoodAliasService.remember(picks);
    } catch (error) {
      handleError(error, 'useMealReviewFoods.rememberChanged', { showSnackbar: false });
    }
  }, [changedRows, dishes, foods]);

  return {
    foods,
    items,
    dishes,
    changing: changing
      ? { name: changingName ?? '', isWholeDish: changingDish !== undefined }
      : undefined,
    isReplacing,
    startChange,
    cancelChange,
    replace,
    setGrams,
    rememberChanged,
  };
}
