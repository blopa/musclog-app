import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { DraftIngredientDetailsModal } from '@/components/modals/DraftIngredientDetailsModal';
import type { MealReviewEdit } from '@/components/modals/LogMealModal';
import { type MealReviewFoodSource, SOURCE_LABELS } from '@/components/modals/MealReviewFoodList';
import { useSnackbar } from '@/context/SnackbarContext';
import type Meal from '@/database/models/Meal';
import type { MealType } from '@/database/models/NutritionLog';
import { type StoredFoodSummary, useStoredFoods } from '@/hooks/useStoredFoods';
import { useSubModalState } from '@/hooks/useSubModalVisibility';
import type { UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import { ingredientFromPickedFood } from '@/services/pickedFoodIngredient';
import { rememberReviewPicks } from '@/services/reviewPicks';
import { savedRow } from '@/services/savedItemMatch';
import { FOOD_NAME_MAX, GRAMS_RANGE } from '@/utils/aiFoodLog/contract';
import type { TrackMealIngredient } from '@/utils/coachAI';
import { type FoodAmountValue, sanitizeVolumeEntry } from '@/utils/foodAmountEntry';
import { handleError } from '@/utils/handleError';
import type { IngredientDraft } from '@/utils/ingredientDraft';
import {
  dishGrams,
  groupDishes,
  planReplacement,
  wholeDishAt,
  withDishGrams,
  withRowRemoved,
  withRowSet,
  withRowsReplaced,
} from '@/utils/mealReviewDishes';
import {
  basisFromTracked,
  draftFromTracked,
  isPickedLink,
  type ReviewOrigin,
  trackedFromDraft,
} from '@/utils/trackedIngredientDraft';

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
const MAX_SINGLE_FOOD_GRAMS = 9999;

type EditTarget = {
  position: number;
  row: TrackMealIngredient;
  name: string;
  source: MealReviewFoodSource | null;
  query: string;
  canReplaceWithMeal: boolean;
};

type DetailsProps = Parameters<typeof DraftIngredientDetailsModal<ReviewOrigin>>[0];

const originFoodId = (origin: ReviewOrigin) => origin.foodId;

type MealReviewFoodsOptions = {
  ingredients: TrackMealIngredient[] | undefined;
  edit: MealReviewEdit;
  onEdit: (patch: MealReviewEdit) => void;
  visible: boolean;
  mealType?: MealType;
};

export function useMealReviewFoods({
  ingredients,
  edit,
  onEdit,
  visible,
  mealType,
}: MealReviewFoodsOptions) {
  const { t } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const foods = edit.ingredients ?? ingredients ?? NO_FOODS;
  const changedRows = useMemo(() => new Set(edit.changedRows), [edit.changedRows]);
  const dishes = useMemo(() => groupDishes(foods), [foods]);
  const [changing, setChanging] = useSubModalState<number[] | null>(visible, null);
  const [editing, setEditing] = useSubModalState<EditTarget | null>(visible, null);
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

      const { grams, keepsGrams, tag, base, isOnlyDish } = planReplacement(
        foods,
        positions,
        edit.portionGrams
      );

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

        onEdit({
          ...withRowsReplaced(foods, changedRows, positions, replacement),
          ...(isOnlyDish ? { portionGrams: undefined } : {}),
        });
      } catch (error) {
        handleError(error, 'useMealReviewFoods.replace', { showSnackbar: false });
        showSnackbar('error', t('food.estimateReview.replaceFailed'));
      } finally {
        setIsReplacing(false);
      }
    },
    [changing, setChanging, foods, edit.portionGrams, changedRows, onEdit, showSnackbar, t]
  );

  const setGrams = useCallback(
    (positions: number[], grams: number) =>
      onEdit({ ingredients: withDishGrams(foods, positions, grams) }),
    [foods, onEdit]
  );

  const setSingleFoodAmount = useCallback(
    (next: FoodAmountValue) => {
      if (foods.length !== 1) {
        return;
      }

      const rawAmount = Number.isFinite(next.amount) ? next.amount : 0;
      const targetGrams = Math.min(MAX_SINGLE_FOOD_GRAMS, Math.max(0, rawAmount));
      const scaled = targetGrams > 0 ? withDishGrams(foods, [0], targetGrams) : [...foods];
      const {
        enteredUnit: _enteredUnit,
        enteredAmount: _enteredAmount,
        gramsPerMl: _gramsPerMl,
        ...cleanRow
      } = scaled[0];

      let nextRow: TrackMealIngredient;
      if (targetGrams > 0) {
        nextRow = { ...cleanRow, ...sanitizeVolumeEntry(next) };
      } else if (next.enteredUnit !== undefined) {
        nextRow = {
          ...cleanRow,
          enteredUnit: next.enteredUnit,
          enteredAmount: next.enteredAmount,
          ...(next.gramsPerMl !== undefined ? { gramsPerMl: next.gramsPerMl } : {}),
        };
      } else {
        nextRow = cleanRow;
      }

      onEdit({
        ingredients: [nextRow],
        portionGrams: targetGrams > 0 ? undefined : 0,
      });
    },
    [foods, onEdit]
  );

  const startEdit = useCallback(
    (position: number, portionGrams?: number) => {
      let rows = foods;
      if (portionGrams !== undefined) {
        const everything = foods.map((_, index) => index);
        if (Math.abs(dishGrams(foods, everything) - portionGrams) > 1e-6) {
          rows = withDishGrams(foods, everything, portionGrams);
          onEdit({ ingredients: rows, portionGrams: undefined });
        }
      }

      const { name, source } = items[position];
      const dish = wholeDishAt(foods, [position]);
      setEditing({
        position,
        row: rows[position],
        name,
        source,
        query: dish?.tag?.name ?? foods[position].name,
        canReplaceWithMeal: dish !== undefined,
      });
    },
    [foods, items, onEdit, setEditing]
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
      onEdit(
        withRowSet(
          foods,
          changedRows,
          editing.position,
          trackedFromDraft(draft, editing.row),
          isChanged
        )
      );
    },
    [changedRows, editing, foods, onEdit, setEditing]
  );

  const removeEdited = useCallback(() => {
    if (!editing) {
      return;
    }

    setEditing(null);
    onEdit(withRowRemoved(foods, changedRows, editing.position));
  }, [changedRows, editing, foods, onEdit, setEditing]);

  const guardedDraft = useCallback(
    async (
      scope: string,
      resolve: () => Promise<IngredientDraft<ReviewOrigin> | string>
    ): Promise<IngredientDraft<ReviewOrigin> | null> => {
      try {
        const result = await resolve();
        if (typeof result === 'string') {
          showSnackbar('error', t(result));

          return null;
        }

        return result;
      } catch (error) {
        handleError(error, scope, { showSnackbar: false });
        showSnackbar('error', t('food.estimateReview.replaceFailed'));

        return null;
      }
    },
    [showSnackbar, t]
  );

  const replaceEdited = useCallback(
    (draft: IngredientDraft<ReviewOrigin>, pick: UnifiedFoodResult) =>
      guardedDraft('useMealReviewFoods.replaceEdited', async () => {
        if (!editing) {
          return REFUSED_PICKS.noNutrition;
        }

        const {
          enteredUnit: _enteredUnit,
          enteredAmount: _enteredAmount,
          gramsPerMl: _gramsPerMl,
          ...baseRow
        } = editing.row;
        const result = await ingredientFromPickedFood(
          { ...baseRow, grams: draft.grams, mealId: undefined },
          pick
        );
        if (!result.ok) {
          return REFUSED_PICKS[result.reason];
        }

        return {
          name: pick.name || result.ingredient.name,
          grams: draft.grams,
          nutritionPer100g: basisFromTracked(result.ingredient),
          origin: { foodId: result.ingredient.foodId },
          sourceLabel: t(SOURCE_LABELS.yours.labelKey),
        };
      }),
    [editing, guardedDraft, t]
  );

  const replaceEditedWithMeal = useCallback(
    (draft: IngredientDraft<ReviewOrigin>, meal: Meal) =>
      guardedDraft('useMealReviewFoods.replaceEditedWithMeal', async () => {
        const row = await savedRow({ kind: 'meal', id: meal.id }, draft.grams, editing?.row.item);
        if (!row) {
          return REFUSED_PICKS.mealUnusable;
        }

        return {
          name: row.name,
          grams: row.grams,
          nutritionPer100g: basisFromTracked(row),
          origin: { mealId: meal.id },
          sourceLabel: t(SOURCE_LABELS.savedMeal.labelKey),
        };
      }),
    [editing, guardedDraft, t]
  );

  const details = useMemo<DetailsProps | undefined>(
    () =>
      editing
        ? {
            initial: draftFromTracked(
              editing.row,
              editing.name,
              editing.source ? t(SOURCE_LABELS[editing.source].labelKey) : ''
            ),
            onClose: cancelEdit,
            onApply: applyEdit,
            onRemove: foods.length > 1 ? removeEdited : undefined,
            onReplace: replaceEdited,
            onReplaceMeal: editing.canReplaceWithMeal ? replaceEditedWithMeal : undefined,
            gramsRange: GRAMS_RANGE,
            maxNameLength: FOOD_NAME_MAX,
            mealType,
            searchQuery: editing.query,
            getLocalFoodId: originFoodId,
          }
        : undefined,
    [
      applyEdit,
      cancelEdit,
      editing,
      foods.length,
      mealType,
      removeEdited,
      replaceEdited,
      replaceEditedWithMeal,
      t,
    ]
  );

  const rememberChanged = useCallback(
    () => rememberReviewPicks(foods, edit.changedRows),
    [edit.changedRows, foods]
  );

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
    details,
    setGrams,
    setSingleFoodAmount,
    rememberChanged,
  };
}
