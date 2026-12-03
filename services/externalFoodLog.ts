import { randomUUID } from 'expo-crypto';

import { getEnglishFoundationFoodText } from '@/data/foundationFoodCatalogue';
import type { MealType } from '@/database/models/NutritionLog';
import { FoodService } from '@/database/services/FoodService';
import { NutritionService } from '@/database/services/NutritionService';
import { SettingsService } from '@/database/services/SettingsService';
import type { FoodLogDraft, FoodLogParseError } from '@/utils/aiFoodLog/contract';
import {
  buildFoodLogInstructions,
  type FoundationFoodReference,
} from '@/utils/aiFoodLog/instructions';
import {
  type FoodLogGrouping,
  type FoodLogIngredient,
  partitionResolved,
  resolveGrouping,
  toBatchIngredients,
  toIngredients,
} from '@/utils/aiFoodLog/logPlan';
import { parseFoodLogText } from '@/utils/aiFoodLog/parse';
import { handleError } from '@/utils/handleError';

const FOUNDATION_FOODS_LIMIT = 200;

export async function loadFoodLogInstructions(language: string): Promise<string> {
  let foundationFoods: FoundationFoodReference[] = [];
  try {
    if (await SettingsService.getSendFoundationFoodsToLlm()) {
      const foods = await FoodService.getFoundationFoods(FOUNDATION_FOODS_LIMIT);
      foundationFoods = foods.map((food) => ({
        id: food.id,
        name: getEnglishFoundationFoodText(food).name,
      }));
    }
  } catch (error) {
    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    handleError(error, 'externalFoodLog.loadFoundationFoods');
  }

  return buildFoodLogInstructions({ language, foundationFoods });
}

export type ExternalFoodLogReview = {
  log: FoodLogDraft;
  ingredients: FoodLogIngredient[];
  skippedFoods: number;
  unresolvedNames: string[];
};

export type ExternalFoodLogReadResult =
  ({ ok: true } & ExternalFoodLogReview) | { ok: false; error: FoodLogParseError };

export async function readExternalFoodLog(text: string): Promise<ExternalFoodLogReadResult> {
  const parsed = parseFoodLogText(text);
  if (!parsed.ok) {
    return parsed;
  }

  const ingredients = toIngredients(parsed.log.foods);
  const resolved = ingredients.some((ingredient) => ingredient.foodId)
    ? await NutritionService.normalizeAiMealIngredients(ingredients)
    : ingredients;
  const { usable, unresolved } = partitionResolved(resolved);
  if (usable.length === 0) {
    return { ok: false, error: 'noFoods' };
  }

  return {
    ok: true,
    log: parsed.log,
    ingredients: usable,
    skippedFoods: parsed.skippedFoods,
    unresolvedNames: unresolved.map((ingredient) => ingredient.name),
  };
}

export function logExternalFoods({
  ingredients,
  date,
  time,
  mealType,
  grouping,
}: {
  ingredients: readonly FoodLogIngredient[];
  date: Date;
  time: Date;
  mealType: MealType;
  grouping: FoodLogGrouping;
}) {
  const resolvedGrouping = resolveGrouping(ingredients, grouping);

  return NutritionService.logCustomMealsBatch(toBatchIngredients(ingredients), date, mealType, {
    consumedTime: time,
    ...(resolvedGrouping.grouped
      ? { groupId: randomUUID(), loggedMealName: resolvedGrouping.loggedMealName }
      : {}),
  });
}
