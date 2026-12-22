import type Food from '@/database/models/Food';
import { FoodService } from '@/database/services/FoodService';
import type { UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import {
  mealPlanIngredientFromPickedFood,
  type MealPlanReplacementRefusal,
} from '@/services/mealPlanReplacement';
import { ingredientFromPickedFood } from '@/services/pickedFoodIngredient';
import { type FoodLogIngredient, sumIngredients } from '@/utils/aiFoodLog/logPlan';
import { digestibleCarbs } from '@/utils/carbsConvention';
import { cnfExternalId, type CnfProduct } from '@/utils/cnf/cnfTypes';
import {
  reviewedMicrosFromNutrition,
  parseProductNutritionPer100g,
} from '@/utils/externalFoodProduct';
import { resolveRoundedPer100gCaloriesForDisplay } from '@/utils/inferCaloriesFromMacros';
import {
  isPlausibleMealPlanNutrition,
  type MealPlanNutritionPer100g,
  mealPlanNutritionSchema,
} from '@/utils/mealPlanContract';
import { roundToDecimalPlaces } from '@/utils/roundDecimal';

export type ExternalFoodLogReplacement =
  | {
      ok: true;
      ingredient: FoodLogIngredient;
      nutritionPer100g: MealPlanNutritionPer100g;
      microsPer100g?: Food['micros'];
      pendingPick?: UnifiedFoodResult;
    }
  | { ok: false; reason: MealPlanReplacementRefusal };

export type ExternalFoodLogPendingPicks = ReadonlyMap<FoodLogIngredient, UnifiedFoodResult>;

function scaledIngredient(
  name: string,
  grams: number,
  nutrition: MealPlanNutritionPer100g,
  foodId?: string
): FoodLogIngredient {
  const scale = (value: number) => roundToDecimalPlaces((value * grams) / 100);
  return {
    name,
    grams,
    kcal: scale(nutrition.calories),
    protein: scale(nutrition.protein),
    // Unlinked ingredients use the AI-log net-carb convention until a provider food is linked.
    carbs: scale(foodId ? nutrition.carbs : digestibleCarbs(nutrition.carbs, nutrition.fiber)),
    fat: scale(nutrition.fat),
    fiber: scale(nutrition.fiber),
    hasOwnMacros: true,
    ...(foodId ? { foodId } : {}),
  };
}

function storedPick(food: Food): UnifiedFoodResult {
  return { id: food.id, name: food.name, description: '', source: 'local', _raw: food };
}

async function existingFood(picked: UnifiedFoodResult): Promise<Food | null> {
  if (picked.source === 'openfood') {
    const raw = picked._raw as { _id?: string } | undefined;
    return (
      (await FoodService.getFoodByBarcode(picked.id)) ??
      (raw?._id ? await FoodService.getFoodByExternalId(raw._id) : null)
    );
  }

  const existing = await FoodService.getFoodByExternalId(picked.id);
  if (!existing && picked.source === 'usda') {
    const raw = picked._raw as { gtinUpc?: string } | undefined;
    return raw?.gtinUpc ? FoodService.getFoodByBarcode(raw.gtinUpc) : null;
  }

  return existing;
}

/** Preview a pick without saving a food or diary row. Existing foods keep their actual nutrition. */
export async function previewExternalFoodReplacement(
  current: FoodLogIngredient,
  picked: UnifiedFoodResult
): Promise<ExternalFoodLogReplacement> {
  const local = picked.source === 'local' || picked.source === 'foundation';
  let candidate = picked;
  if (!local) {
    const existing = await existingFood(picked);
    if (existing) {
      candidate = storedPick(existing);
    } else if (
      picked.calories === undefined &&
      picked.protein === undefined &&
      picked.carbs === undefined &&
      picked.fat === undefined
    ) {
      return { ok: false, reason: 'noNutrition' };
    }
  }

  // CNF is supported by ordinary food logging, but not by the meal-plan exchange schema.
  if (candidate.source === 'cnf') {
    const raw = candidate._raw as CnfProduct | undefined;
    if (!raw?.nutrition || candidate.id !== cnfExternalId(raw.foodCode)) {
      return { ok: false, reason: 'unsupported' };
    }

    const data = parseProductNutritionPer100g('cnf', raw);
    const nutrition = mealPlanNutritionSchema.safeParse({
      calories: data.calories > 0 ? data.calories : resolveRoundedPer100gCaloriesForDisplay(data),
      protein: data.protein,
      carbs: data.carbs,
      fat: data.fat,
      fiber: data.fiber,
    });
    if (!nutrition.success || !isPlausibleMealPlanNutrition(nutrition.data)) {
      return { ok: false, reason: 'noNutrition' };
    }

    return {
      ok: true,
      ingredient: scaledIngredient(
        candidate.name.trim() || current.name,
        current.grams,
        nutrition.data
      ),
      nutritionPer100g: nutrition.data,
      microsPer100g: reviewedMicrosFromNutrition(data),
      pendingPick: candidate,
    };
  }

  const replacement = mealPlanIngredientFromPickedFood(current, candidate);
  if (!replacement.ok) {
    return replacement;
  }

  return {
    ok: true,
    ingredient: scaledIngredient(
      replacement.ingredient.name,
      current.grams,
      replacement.ingredient.nutritionPer100g,
      replacement.localFoodId
    ),
    nutritionPer100g: replacement.ingredient.nutritionPer100g,
    microsPer100g: replacement.ingredient.microsPer100g,
    ...(replacement.localFoodId ? {} : { pendingPick: candidate }),
  };
}

/** Only after explicit Log: save provider picks and keep their original food IDs and provenance. */
export async function materializeExternalFoodReplacements(
  ingredients: readonly FoodLogIngredient[],
  pending: ExternalFoodLogPendingPicks
): Promise<FoodLogIngredient[]> {
  const result: FoodLogIngredient[] = [];
  for (const ingredient of ingredients) {
    const picked = pending.get(ingredient);
    if (!picked) {
      result.push(ingredient);
      continue;
    }

    const replacement = await ingredientFromPickedFood(ingredient, picked);
    if (!replacement.ok || !replacement.ingredient.foodId) {
      throw new Error('Reviewed food could not be resolved');
    }

    const actual: FoodLogIngredient = {
      ...ingredient,
      ...replacement.ingredient,
      fiber: replacement.ingredient.fiber ?? 0,
    };
    const before = sumIngredients([ingredient]);
    const after = sumIngredients([actual]);
    if (
      Object.keys(before).some((key) => {
        const metric = key as keyof typeof before;
        return Math.abs(before[metric] - after[metric]) > 0.02;
      })
    ) {
      // A food saved/edited elsewhere after review must not silently change the approved totals.
      throw new Error('Reviewed food nutrition changed');
    }

    result.push(actual);
  }

  return result;
}
