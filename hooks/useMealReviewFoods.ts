import { useCallback, useMemo, useState } from 'react';

import type Food from '@/database/models/Food';
import type { MealType } from '@/database/models/NutritionLog';
import { useGuardedPick } from '@/hooks/usePickedFoodReplacement';
import { type StoredFoodSummary, useStoredFoods } from '@/hooks/useStoredFoods';
import { type MealPick, pickedRow } from '@/services/pickedRow';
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
import { nutritionRules } from '@/utils/rules/nutrition';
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
  grams: number;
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
  const isCleared = edit.portionGrams === 0;
  const foods = useMemo(() => {
    if (isCleared) {
      return stored.map(withoutAmount);
    }

    return edit.portionGrams === undefined ? stored : withMealGrams(stored, edit.portionGrams);
  }, [stored, edit.portionGrams, isCleared]);
  const basis = isCleared ? stored : foods;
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
    async (pick: MealPick) => {
      const positions = changing;
      setChanging(null);
      if (positions === null) {
        return;
      }

      const { grams, keepsGrams, tag, base } = planReplacement(basis, positions);

      setIsReplacing(true);
      try {
        const picked = await runPick('useMealReviewFoods.replace', () =>
          pickedRow(pick, { base, keptGrams: keepsGrams ? grams : undefined, tag })
        );

        if (picked) {
          const replaced = withRowsReplaced(basis, changedRows, positions, picked.row);
          if (isCleared) {
            onEdit(replaced);
          } else {
            commit(replaced);
          }
        }
      } finally {
        setIsReplacing(false);
      }
    },
    [changing, setChanging, basis, changedRows, isCleared, onEdit, commit, runPick]
  );

  const setGrams = useCallback(
    (positions: number[], grams: number) =>
      commit({ ingredients: withDishGrams(basis, positions, grams) }),
    [basis, commit]
  );

  const setSingleFoodAmount = useCallback(
    (next: FoodAmountValue) => {
      if (foods.length !== 1) {
        return;
      }

      const rawAmount = Number.isFinite(next.amount) ? next.amount : 0;
      const targetGrams = Math.min(
        nutritionRules.mealReview.maxPortionGrams,
        Math.max(0, rawAmount)
      );
      const { amount: _amount, ...typed } = next;
      const typedVolume = next.enteredUnit === undefined ? undefined : typed;

      if (targetGrams === 0) {
        onEdit({ ingredients: [{ ...basis[0], volume: typedVolume }], portionGrams: 0 });

        return;
      }

      const [scaled] = withDishGrams(basis, [0], targetGrams);
      commit({ ingredients: [{ ...scaled, volume: sanitizeVolumeEntry(next) }] });
    },
    [foods.length, basis, onEdit, commit]
  );

  const startEdit = useCallback(
    (position: number) => {
      const { name, source } = items[position];
      const dish = wholeDishAt(basis, [position]);
      setEditing({
        position,
        row: basis[position],
        grams: foods[position].grams,
        name,
        source,
        query: dish?.tag?.name ?? basis[position].name,
        canReplaceWithMeal: dish !== undefined,
      });
    },
    [basis, foods, items, setEditing]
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
          basis,
          changedRows,
          editing.position,
          trackedFromDraft(draft, editing.row),
          isChanged
        )
      );
    },
    [changedRows, commit, editing, basis, setEditing]
  );

  const removeEdited = useCallback(() => {
    if (!editing) {
      return;
    }

    setEditing(null);
    commit(withRowRemoved(basis, changedRows, editing.position));
  }, [changedRows, commit, editing, basis, setEditing]);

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
