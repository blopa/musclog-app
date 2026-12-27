import type Meal from '@/database/models/Meal';
import type { UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import {
  ingredientFromPickedFood,
  type PickedResolution,
  type PickedRow,
} from '@/services/pickedFoodIngredient';
import { savedRow } from '@/services/savedItemMatch';
import type { TrackMealIngredient } from '@/utils/coachAI';
import type { IngredientDraft } from '@/utils/ingredientDraft';
import type { ReplacementPlan } from '@/utils/mealReviewDishes';
import { draftFromTracked, type ReviewOrigin } from '@/utils/trackedIngredientDraft';

export type MealPick = { food: UnifiedFoodResult } | { meal: Meal };

export async function pickedRow(
  pick: MealPick,
  { base, keepsGrams }: ReplacementPlan
): Promise<PickedResolution<PickedRow>> {
  if ('meal' in pick) {
    const grams = keepsGrams ? base.grams : undefined;
    const row = await savedRow({ kind: 'meal', id: pick.meal.id }, grams, base.item);

    return row ? { ok: true, value: { row } } : { ok: false, reason: 'mealUnusable' };
  }

  const result = await ingredientFromPickedFood(base, pick.food);
  if (!result.ok || keepsGrams || !result.value.row.foodId) {
    return result;
  }

  const usual = await savedRow({ kind: 'food', id: result.value.row.foodId }, undefined, base.item);

  return usual ? { ok: true, value: { ...result.value, row: usual } } : result;
}

export async function pickedDraft(
  pick: MealPick,
  base: TrackMealIngredient,
  sourceLabel: string
): Promise<PickedResolution<IngredientDraft<ReviewOrigin>>> {
  const result = await pickedRow(pick, { base, keepsGrams: true });
  if (!result.ok) {
    return result;
  }

  const { row, microsPer100g } = result.value;
  const name = ('food' in pick && pick.food.name) || row.name;

  return {
    ok: true,
    value: {
      ...draftFromTracked(row, name, sourceLabel),
      grams: base.grams,
      volume: undefined,
      microsPer100g,
    },
  };
}
