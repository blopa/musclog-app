import type { MicrosData } from '@/database/models/Food';
import type Meal from '@/database/models/Meal';
import type { UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import { ingredientFromPickedFood, type REFUSED_PICKS } from '@/services/pickedFoodIngredient';
import { savedRow } from '@/services/savedItemMatch';
import type { TrackMealIngredient, TrackMealItem } from '@/utils/coachAI';
import type { IngredientDraft } from '@/utils/ingredientDraft';
import { draftFromTracked, type ReviewOrigin } from '@/utils/trackedIngredientDraft';

export type MealPick = { food: UnifiedFoodResult } | { meal: Meal };

export type PickedResolution<T> =
  { ok: true; value: T } | { ok: false; reason: keyof typeof REFUSED_PICKS };

type PickedRow = { row: TrackMealIngredient; microsPer100g?: MicrosData };

type PickedRowOptions = {
  base: TrackMealIngredient;
  keptGrams: number | undefined;
  tag?: TrackMealItem;
};

const PER_100_G = 100;

export async function pickedRow(
  pick: MealPick,
  { base, keptGrams, tag }: PickedRowOptions
): Promise<PickedResolution<PickedRow>> {
  if ('meal' in pick) {
    const row = await savedRow({ kind: 'meal', id: pick.meal.id }, keptGrams, tag);

    return row ? { ok: true, value: { row } } : { ok: false, reason: 'mealUnusable' };
  }

  const result = await ingredientFromPickedFood({ ...base, item: tag }, pick.food);
  if (!result.ok) {
    return result;
  }

  const { ingredient, microsPer100g } = result;
  const usual =
    keptGrams === undefined && ingredient.foodId
      ? await savedRow({ kind: 'food', id: ingredient.foodId }, undefined, tag)
      : null;

  return { ok: true, value: { row: usual ?? ingredient, microsPer100g } };
}

export async function pickedDraft(
  pick: MealPick,
  base: TrackMealIngredient,
  sourceLabel: string
): Promise<PickedResolution<IngredientDraft<ReviewOrigin>>> {
  const grams = base.grams > 0 ? base.grams : PER_100_G;
  const result = await pickedRow(pick, {
    base: { ...base, grams },
    keptGrams: grams,
    tag: base.item,
  });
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
