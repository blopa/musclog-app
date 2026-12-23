import type Food from '@/database/models/Food';
import type { UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import type {
  ResolvedMealPlan,
  ResolvedMealPlanIngredient,
} from '@/services/mealPlanIngredientResolution';
import type { SearchResultProduct } from '@/types/openFoodFacts';
import {
  parseProductNutritionPer100g,
  reviewedMicrosFromNutrition,
} from '@/utils/externalFoodProduct';
import { resolveRoundedPer100gCaloriesForDisplay } from '@/utils/inferCaloriesFromMacros';
import {
  isPlausibleMealPlanNutrition,
  type MealPlanNutritionPer100g,
  mealPlanNutritionSchema,
} from '@/utils/mealPlanContract';
import type { USDAFood } from '@/utils/usdaMapper';

const OFF_BARCODE = /^[0-9]{4,24}$/;
const USDA_FDC_ID = /^[1-9][0-9]{0,9}$/;
const MAX_NAME_LENGTH = 120;

type IngredientAmount = Pick<ResolvedMealPlanIngredient, 'name' | 'grams'>;

export type MealPlanLocalFoods = ReadonlyMap<ResolvedMealPlanIngredient, string>;
export type MealPlanDraft = { plan: ResolvedMealPlan; localFoods: MealPlanLocalFoods };
export type MealPlanIngredientTarget = { recipeId: string; index: number };
export type MealPlanReplacementRefusal = 'perServing' | 'noNutrition' | 'unsupported';
export type MealPlanReplacement =
  | { ok: true; ingredient: ResolvedMealPlanIngredient; localFoodId?: string }
  | { ok: false; reason: MealPlanReplacementRefusal };

const refused = (reason: MealPlanReplacementRefusal): MealPlanReplacement => ({
  ok: false,
  reason,
});

function readNutrition(input: unknown): MealPlanNutritionPer100g | null {
  const parsed = mealPlanNutritionSchema.safeParse(input);
  return parsed.success && isPlausibleMealPlanNutrition(parsed.data) ? parsed.data : null;
}

function fromStoredFood(current: IngredientAmount, food: Food): MealPlanReplacement {
  if (food.deletedAt) {
    return refused('unsupported');
  }

  if (food.resolvedNutritionBasis !== 'per_100g') {
    return refused('perServing');
  }

  const nutritionPer100g = readNutrition({
    calories: food.calories,
    protein: food.protein,
    carbs: food.carbs,
    fat: food.fat,
    fiber: food.fiber,
  });
  if (!nutritionPer100g) {
    return refused('noNutrition');
  }

  return {
    ok: true,
    localFoodId: food.id,
    ingredient: {
      name: food.name,
      grams: current.grams,
      source: 'ai',
      externalId: null,
      nutritionPer100g,
      microsPer100g: food.micros,
      nutritionStatus: 'ai-estimate',
    },
  };
}

function fromProduct(
  current: IngredientAmount,
  picked: UnifiedFoodResult,
  source: 'openfood' | 'usda'
): MealPlanReplacement {
  const isOff = source === 'openfood';
  if (!picked._raw || !(isOff ? OFF_BARCODE : USDA_FDC_ID).test(picked.id)) {
    return refused('unsupported');
  }

  const product = parseProductNutritionPer100g(
    source,
    picked._raw as SearchResultProduct | USDAFood
  );
  const nutritionPer100g = readNutrition({
    calories:
      product.calories > 0 ? product.calories : resolveRoundedPer100gCaloriesForDisplay(product),
    protein: product.protein,
    carbs: product.carbs,
    fat: product.fat,
    fiber: product.fiber,
  });
  if (!nutritionPer100g) {
    return refused('noNutrition');
  }

  const name = picked.name.trim().slice(0, MAX_NAME_LENGTH) || current.name;
  const fields = {
    name,
    grams: current.grams,
    nutritionPer100g,
    providerName: name,
    microsPer100g: reviewedMicrosFromNutrition(product),
  };
  return {
    ok: true,
    ingredient: isOff
      ? { ...fields, source: 'off', externalId: picked.id, nutritionStatus: 'provider' }
      : { ...fields, source: 'usda', externalId: picked.id, nutritionStatus: 'provider' },
  };
}

/** Pure: the amount stays the assistant's, nothing is written until the plan is saved. */
export function mealPlanIngredientFromPickedFood(
  current: IngredientAmount,
  picked: UnifiedFoodResult
): MealPlanReplacement {
  switch (picked.source) {
    case 'local':
    case 'foundation':
      return picked._raw ? fromStoredFood(current, picked._raw as Food) : refused('unsupported');
    case 'openfood':
    case 'usda':
      return fromProduct(current, picked, picked.source);
    case 'cnf':
      return refused('unsupported');
  }
}

export function applyMealPlanReplacement(
  draft: MealPlanDraft,
  target: MealPlanIngredientTarget,
  replacement: Extract<MealPlanReplacement, { ok: true }>
): MealPlanDraft {
  const recipe = draft.plan.recipes.find(({ id }) => id === target.recipeId);
  const previous = recipe?.ingredients[target.index];
  if (!recipe || !previous) {
    return draft;
  }

  const localFoods = new Map(draft.localFoods);
  localFoods.delete(previous);
  if (replacement.localFoodId) {
    localFoods.set(replacement.ingredient, replacement.localFoodId);
  }

  return {
    localFoods,
    plan: {
      ...draft.plan,
      recipes: draft.plan.recipes.map((item) =>
        item === recipe
          ? {
              ...item,
              ingredients: item.ingredients.map((ingredient, position) =>
                position === target.index ? replacement.ingredient : ingredient
              ),
            }
          : item
      ),
    },
  };
}

export function removeMealPlanIngredient(
  draft: MealPlanDraft,
  target: MealPlanIngredientTarget
): MealPlanDraft {
  const recipe = draft.plan.recipes.find(({ id }) => id === target.recipeId);
  const ingredient = recipe?.ingredients[target.index];
  if (!recipe || !ingredient || recipe.ingredients.length <= 1) {
    return draft;
  }

  const localFoods = new Map(draft.localFoods);
  localFoods.delete(ingredient);
  return {
    localFoods,
    plan: {
      ...draft.plan,
      recipes: draft.plan.recipes.map((item) =>
        item === recipe
          ? { ...item, ingredients: item.ingredients.filter((_, index) => index !== target.index) }
          : item
      ),
    },
  };
}

export function mealPlanNeedsNutritionReview({ plan, localFoods }: MealPlanDraft): boolean {
  return plan.recipes.some((recipe) =>
    recipe.ingredients.some(
      (ingredient) => !localFoods.has(ingredient) && ingredient.nutritionStatus !== 'provider'
    )
  );
}
