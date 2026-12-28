import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type Food from '@/database/models/Food';
import type { MealType } from '@/database/models/NutritionLog';
import { useGuardedPick } from '@/hooks/useGuardedPick';
import { type StoredFoodSummary, useStoredFoods } from '@/hooks/useStoredFoods';
import { type MealPick, pickedRow } from '@/services/pickedRow';
import type { TrackMealIngredient } from '@/utils/coachNutritionTypes';
import { type FoodAmountValue, sanitizeVolumeEntry } from '@/utils/foodAmountEntry';
import { foodTableLanguage, foodTableName } from '@/utils/foodTable/cnfFoodNames';
import { tableFoodCodeOf } from '@/utils/foodTable/hasFoodTableRows';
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
  tableName?: string;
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
  tableName?: string;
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
  const { i18n } = useTranslation();
  const language = foodTableLanguage(i18n.resolvedLanguage ?? i18n.language);
  const stored = edit.ingredients ?? ingredients ?? NO_FOODS;
  const isCleared = edit.portionGrams === 0;
  const rows = useMemo(
    () => (edit.portionGrams === undefined ? stored : withMealGrams(stored, edit.portionGrams)),
    [stored, edit.portionGrams]
  );
  const foods = useMemo(() => (isCleared ? rows.map(withoutAmount) : rows), [rows, isCleared]);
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
        const tableCode = tableFoodCodeOf(food);

        return {
          food,
          name: storedSummary?.name ?? food.name,
          source: sourceOf(food, storedSummary),
          tableName: tableCode === undefined ? undefined : foodTableName(tableCode, language),
          record: storedSummary?.food,
        };
      }),
    [foods, storedFood, language]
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

      const plan = planReplacement(rows, positions);

      setIsReplacing(true);
      try {
        const picked = await runPick('useMealReviewFoods.replace', () => pickedRow(pick, plan));

        if (picked) {
          const replaced = withRowsReplaced(rows, changedRows, positions, picked.row);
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
    [changing, setChanging, rows, changedRows, isCleared, onEdit, commit, runPick]
  );

  const setGrams = useCallback(
    (positions: number[], grams: number) =>
      commit({ ingredients: withDishGrams(rows, positions, grams) }),
    [rows, commit]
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
        onEdit({ ingredients: [{ ...rows[0], volume: typedVolume }], portionGrams: 0 });

        return;
      }

      const [scaled] = withDishGrams(rows, [0], targetGrams);
      commit({ ingredients: [{ ...scaled, volume: sanitizeVolumeEntry(next) }] });
    },
    [foods.length, rows, onEdit, commit]
  );

  const startEdit = useCallback(
    (position: number) => {
      const { name, source, tableName } = items[position];
      const dish = wholeDishAt(rows, [position]);
      setEditing({
        position,
        row: rows[position],
        grams: foods[position].grams,
        name,
        source,
        tableName,
        query: dish?.tag?.name ?? rows[position].name,
        canReplaceWithMeal: dish !== undefined,
      });
    },
    [rows, foods, items, setEditing]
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
          rows,
          changedRows,
          editing.position,
          trackedFromDraft(draft, editing.row),
          isChanged
        )
      );
    },
    [changedRows, commit, editing, rows, setEditing]
  );

  const removeEdited = useCallback(() => {
    if (!editing) {
      return;
    }

    setEditing(null);
    commit(withRowRemoved(rows, changedRows, editing.position));
  }, [changedRows, commit, editing, rows, setEditing]);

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
