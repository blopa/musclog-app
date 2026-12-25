import { useCallback, useMemo, useState } from 'react';

import type Food from '@/database/models/Food';
import type Meal from '@/database/models/Meal';
import type { MealType } from '@/database/models/NutritionLog';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useGuardedPick } from '@/hooks/usePickedFoodReplacement';
import { type StoredFoodSummary, useStoredFoods } from '@/hooks/useStoredFoods';
import type { UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import { ingredientFromPickedFood } from '@/services/pickedFoodIngredient';
import { savedRow } from '@/services/savedItemMatch';
import type { TrackMealIngredient } from '@/utils/coachAI';
import { type FoodAmountValue, sanitizeVolumeEntry } from '@/utils/foodAmountEntry';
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
  record?: Food;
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

const withoutAmount = (food: TrackMealIngredient): TrackMealIngredient => ({
  ...food,
  grams: 0,
  kcal: 0,
  protein: 0,
  carbs: 0,
  fat: 0,
  fiber: 0,
});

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
  const runPick = useGuardedPick();
  const stored = edit.ingredients ?? ingredients ?? NO_FOODS;
  const foods = useMemo(() => {
    if (edit.portionGrams === undefined) {
      return stored;
    }

    return edit.portionGrams > 0
      ? withMealGrams(stored, edit.portionGrams)
      : stored.map(withoutAmount);
  }, [stored, edit.portionGrams]);
  const changedRows = useMemo(() => new Set(edit.changedRows), [edit.changedRows]);
  const dishes = useMemo(() => groupDishes(foods), [foods]);
  const [changing, setChanging] = useState<number[] | null>(null);
  const [editing, setEditing] = useState<MealRowTarget | null>(null);
  const [isReplacing, setIsReplacing] = useState(false);
  // Preserves macro density if a single food is cleared to 0 g and then given a positive weight again.
  const [lastPositiveSingle, setLastPositiveSingle] = useKeyedState<TrackMealIngredient | null>(
    () => null,
    [ingredients]
  );
  const storedFood = useStoredFoods(foods);
  const commit = useCallback(
    (patch: { ingredients: TrackMealIngredient[]; changedRows?: number[] }) => {
      setLastPositiveSingle(null);
      onEdit({ ...patch, portionGrams: undefined });
    },
    [onEdit, setLastPositiveSingle]
  );

  const items = useMemo<MealReviewItem[]>(
    () =>
      foods.map((food) => {
        const storedSummary = storedFood(food);

        return {
          food,
          name: storedSummary?.name ?? food.name,
          source: sourceOf(food, storedSummary),
          record: storedSummary?.food,
        };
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
        const replacement = await runPick('useMealReviewFoods.replace', async () => {
          if ('meal' in pick) {
            const row = await savedRow(
              { kind: 'meal', id: pick.meal.id },
              keepsGrams ? grams : undefined,
              tag
            );

            return row ? { ok: true, value: row } : { ok: false, reason: 'mealUnusable' };
          }

          const result = await ingredientFromPickedFood({ ...base, item: tag }, pick.food);
          if (!result.ok) {
            return result;
          }

          let ingredient = result.ingredient;
          const { foodId } = ingredient;
          if (!keepsGrams && foodId) {
            ingredient =
              (await savedRow({ kind: 'food', id: foodId }, undefined, tag)) ?? ingredient;
          }

          return { ok: true, value: ingredient };
        });

        if (replacement) {
          commit(withRowsReplaced(foods, changedRows, positions, replacement));
        }
      } finally {
        setIsReplacing(false);
      }
    },
    [changing, setChanging, foods, changedRows, commit, runPick]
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
      const { amount: _amount, ...typed } = next;
      const typedVolume = next.enteredUnit === undefined ? undefined : typed;

      if (targetGrams === 0) {
        if (foods[0].grams > 0) {
          setLastPositiveSingle(foods[0]);
        }

        onEdit({
          ingredients: [{ ...withoutAmount(foods[0]), volume: typedVolume }],
          portionGrams: undefined,
        });

        return;
      }

      const base = foods[0].grams > 0 ? foods[0] : (lastPositiveSingle ?? foods[0]);
      const scaled = withDishGrams([base], [0], targetGrams);
      setLastPositiveSingle(null);
      onEdit({
        ingredients: [{ ...scaled[0], volume: sanitizeVolumeEntry(next) }],
        portionGrams: undefined,
      });
    },
    [foods, lastPositiveSingle, onEdit, setLastPositiveSingle]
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
