import type Meal from '@/database/models/Meal';
import type { UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import {
  ingredientFromPickedFood,
  normalizePickedFood,
  type PickedResolution,
  type PickedRow,
  resolvePickedFood,
} from '@/services/pickedFoodIngredient';
import { savedRow } from '@/services/savedItemMatch';
import type { TrackMealIngredient } from '@/utils/coachNutritionTypes';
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

  if (keepsGrams) {
    return ingredientFromPickedFood(base, pick.food);
  }

  const resolved = await resolvePickedFood(pick.food);
  if (!resolved.ok) {
    return resolved;
  }

  const food = resolved.value;
  const row = await savedRow({ kind: 'food', id: food.id }, undefined, base.item);
  if (row) {
    return { ok: true, value: { row, microsPer100g: food.micros } };
  }

  return { ok: true, value: await normalizePickedFood(base, food) };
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
