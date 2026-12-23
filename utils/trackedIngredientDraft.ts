import { digestibleCarbs, storedMealCarbs } from '@/utils/carbsConvention';
import type { TrackMealIngredient } from '@/utils/coachAI';
import { sanitizeVolumeEntry } from '@/utils/foodAmountEntry';
import { type IngredientDraft, portionNutrition } from '@/utils/ingredientDraft';
import type { MealPlanNutritionPer100g } from '@/utils/mealPlanContract';

export type ReviewOrigin = { foodId?: string; mealId?: string };

export function basisFromTracked(row: TrackMealIngredient): MealPlanNutritionPer100g {
  const scale = (value: number) => (row.grams > 0 ? (value / row.grams) * 100 : 0);

  return {
    calories: scale(row.kcal),
    protein: scale(row.protein),
    carbs: scale(storedMealCarbs(row)),
    fat: scale(row.fat),
    fiber: scale(row.fiber ?? 0),
  };
}

export function draftFromTracked(
  row: TrackMealIngredient,
  name: string,
  sourceLabel: string
): IngredientDraft<ReviewOrigin> {
  return {
    name,
    grams: row.grams,
    nutritionPer100g: basisFromTracked(row),
    origin: { foodId: row.foodId, mealId: row.mealId },
    sourceLabel,
    ...sanitizeVolumeEntry(row),
  };
}

export function trackedFromDraft(
  draft: IngredientDraft<ReviewOrigin>,
  original: TrackMealIngredient
): TrackMealIngredient {
  const { origin } = draft;
  const {
    foodId: _foodId,
    mealId: _mealId,
    enteredUnit: _enteredUnit,
    enteredAmount: _enteredAmount,
    gramsPerMl: _gramsPerMl,
    ...rest
  } = original;
  const nutrients = portionNutrition(draft.nutritionPer100g, draft.grams);
  const linked = Boolean(origin?.foodId || origin?.mealId);

  return {
    ...rest,
    name: origin ? original.name : draft.name,
    grams: draft.grams,
    kcal: nutrients.calories,
    protein: nutrients.protein,
    carbs: linked ? nutrients.carbs : digestibleCarbs(nutrients.carbs, nutrients.fiber),
    fat: nutrients.fat,
    fiber: nutrients.fiber,
    ...sanitizeVolumeEntry(draft),
    ...(origin?.foodId ? { foodId: origin.foodId } : {}),
    ...(origin?.mealId ? { mealId: origin.mealId } : {}),
    ...(original.item && draft.grams !== original.grams
      ? { item: { ...original.item, said: true } }
      : {}),
  };
}

export function isPickedLink(
  draft: IngredientDraft<ReviewOrigin>,
  original: TrackMealIngredient
): boolean {
  const { origin } = draft;
  if (!origin || !(origin.foodId || origin.mealId)) {
    return false;
  }

  return origin.foodId !== original.foodId || origin.mealId !== original.mealId;
}
