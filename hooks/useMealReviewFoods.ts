import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useSnackbar } from '@/context/SnackbarContext';
import type Meal from '@/database/models/Meal';
import type { MealType } from '@/database/models/NutritionLog';
import { type StoredFoodSummary, useStoredFoods } from '@/hooks/useStoredFoods';
import type { UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import { ingredientFromPickedFood, REFUSED_PICKS } from '@/services/pickedFoodIngredient';
import { savedRow } from '@/services/savedItemMatch';
import type { TrackMealIngredient } from '@/utils/coachAI';
import { type FoodAmountValue, sanitizeVolumeEntry } from '@/utils/foodAmountEntry';
import { handleError } from '@/utils/handleError';
import type { IngredientDraft } from '@/utils/ingredientDraft';
import {
  groupDishes,
  planReplacement,
  wholeDishAt,
  withDishGrams,
  withMealGrams,
  withRowRemoved,
  withRowSet,
  withRowsReplaced,
} from '@/utils/mealReviewDishes';
import { isPickedLink, type ReviewOrigin, trackedFromDraft } from '@/utils/trackedIngredientDraft';

export type MealReviewFoodSource = 'savedMeal' | 'yours' | 'savedEstimate' | 'estimate';

export type MealReviewEdit = {
  ingredients?: TrackMealIngredient[];
  changedRows?: number[];
  portionGrams?: number;
};

export type MealReviewEditState = {
  edit: MealReviewEdit;
  onEdit: (patch: MealReviewEdit) => void;
};

export type MealReviewItem = {
  food: TrackMealIngredient;
  name: string;
  source: MealReviewFoodSource | null;
};

type MealReviewPick = { food: UnifiedFoodResult } | { meal: Meal };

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
const MAX_SINGLE_FOOD_GRAMS = 9999;

type MealRowTarget = {
  position: number;
  row: TrackMealIngredient;
  name: string;
  source: MealReviewFoodSource | null;
  query: string;
  canReplaceWithMeal: boolean;
};

export type MealRowEditorState = {
  target: MealRowTarget;
  mealType?: MealType;
  onClose: () => void;
  onApply: (draft: IngredientDraft<ReviewOrigin>) => void;
  onRemove?: () => void;
};

type MealReviewFoodsOptions = MealReviewEditState & {
  ingredients: TrackMealIngredient[] | undefined;
  mealType?: MealType;
};

export function useMealReviewFoods({
  ingredients,
  edit,
  onEdit,
  mealType,
}: MealReviewFoodsOptions) {
  const { t } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const stored = edit.ingredients ?? ingredients ?? NO_FOODS;
  const foods = useMemo(
    () => (edit.portionGrams ? withMealGrams(stored, edit.portionGrams) : stored),
    [stored, edit.portionGrams]
  );
  const changedRows = useMemo(() => new Set(edit.changedRows), [edit.changedRows]);
  const dishes = useMemo(() => groupDishes(foods), [foods]);
  const [changing, setChanging] = useState<number[] | null>(null);
  const [editing, setEditing] = useState<MealRowTarget | null>(null);
  const [isReplacing, setIsReplacing] = useState(false);
  const storedFood = useStoredFoods(foods);
  const commit = useCallback(
    (patch: { ingredients: TrackMealIngredient[]; changedRows?: number[] }) =>
      onEdit({ ...patch, portionGrams: undefined }),
    [onEdit]
  );

  const items = useMemo<MealReviewItem[]>(
    () =>
      foods.map((food) => {
        const stored = storedFood(food);

        return { food, name: stored?.name ?? food.name, source: sourceOf(food, stored) };
      }),
    [foods, storedFood]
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

      const { grams, keepsGrams, tag, base } = planReplacement(foods, positions);

      setIsReplacing(true);
      try {
        let replacement: TrackMealIngredient | null;
        if ('meal' in pick) {
          replacement = await savedRow(
            { kind: 'meal', id: pick.meal.id },
            keepsGrams ? grams : undefined,
            tag
          );
          if (!replacement) {
            showSnackbar('error', t(REFUSED_PICKS.mealUnusable));

            return;
          }
        } else {
          const result = await ingredientFromPickedFood({ ...base, item: tag }, pick.food);
          if (!result.ok) {
            showSnackbar('error', t(REFUSED_PICKS[result.reason]));

            return;
          }

          replacement = result.ingredient;
          const { foodId } = replacement;
          if (!keepsGrams && foodId) {
            replacement =
              (await savedRow({ kind: 'food', id: foodId }, undefined, tag)) ?? replacement;
          }
        }

        commit(withRowsReplaced(foods, changedRows, positions, replacement));
      } catch (error) {
        handleError(error, 'useMealReviewFoods.replace', { showSnackbar: false });
        showSnackbar('error', t('food.estimateReview.replaceFailed'));
      } finally {
        setIsReplacing(false);
      }
    },
    [changing, setChanging, foods, changedRows, commit, showSnackbar, t]
  );

  const setGrams = useCallback(
    (positions: number[], grams: number) =>
      commit({ ingredients: withDishGrams(foods, positions, grams) }),
    [foods, commit]
  );

  const setSingleFoodAmount = useCallback(
    (next: FoodAmountValue) => {
      if (foods.length !== 1) {
        return;
      }

      const rawAmount = Number.isFinite(next.amount) ? next.amount : 0;
      const targetGrams = Math.min(MAX_SINGLE_FOOD_GRAMS, Math.max(0, rawAmount));
      const scaled = targetGrams > 0 ? withDishGrams(foods, [0], targetGrams) : [...foods];
      const { amount: _amount, ...typed } = next;
      const typedVolume = next.enteredUnit === undefined ? undefined : typed;

      onEdit({
        ingredients: [
          { ...scaled[0], volume: targetGrams > 0 ? sanitizeVolumeEntry(next) : typedVolume },
        ],
        portionGrams: targetGrams > 0 ? undefined : 0,
      });
    },
    [foods, onEdit]
  );

  const startEdit = useCallback(
    (position: number) => {
      const { name, source } = items[position];
      const dish = wholeDishAt(foods, [position]);
      setEditing({
        position,
        row: foods[position],
        name,
        source,
        query: dish?.tag?.name ?? foods[position].name,
        canReplaceWithMeal: dish !== undefined,
      });
    },
    [foods, items, setEditing]
  );

  const cancelEdit = useCallback(() => setEditing(null), [setEditing]);

  const applyEdit = useCallback(
    (draft: IngredientDraft<ReviewOrigin>) => {
      if (!editing) {
        return;
      }

      const linked = Boolean(draft.origin?.foodId || draft.origin?.mealId);
      const isChanged =
        linked && (isPickedLink(draft, editing.row) || changedRows.has(editing.position));
      setEditing(null);
      commit(
        withRowSet(
          foods,
          changedRows,
          editing.position,
          trackedFromDraft(draft, editing.row),
          isChanged
        )
      );
    },
    [changedRows, commit, editing, foods, setEditing]
  );

  const removeEdited = useCallback(() => {
    if (!editing) {
      return;
    }

    setEditing(null);
    commit(withRowRemoved(foods, changedRows, editing.position));
  }, [changedRows, commit, editing, foods, setEditing]);

  const editor: MealRowEditorState | undefined = editing
    ? {
        target: editing,
        mealType,
        onClose: cancelEdit,
        onApply: applyEdit,
        onRemove: foods.length > 1 ? removeEdited : undefined,
      }
    : undefined;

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
    startEdit,
    editor,
    setGrams,
    setSingleFoodAmount,
  };
}
