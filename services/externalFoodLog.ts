import { getEnglishFoundationFoodText } from '@/data/foundationFoodCatalogue';
import { FoodService } from '@/database/services/FoodService';
import { NutritionService } from '@/database/services/NutritionService';
import { SettingsService } from '@/database/services/SettingsService';
import type { FoodLogMeal, FoodLogParseError } from '@/utils/aiFoodLog/contract';
import {
  buildFoodLogInstructions,
  type FoundationFoodReference,
} from '@/utils/aiFoodLog/instructions';
import {
  partitionResolved,
  toIngredients,
  toTrackMealIngredients,
} from '@/utils/aiFoodLog/logPlan';
import { parseFoodLogText } from '@/utils/aiFoodLog/parse';
import { type FoodDayMeal, foodDayMealType } from '@/utils/foodDayReview';
import { handleError } from '@/utils/handleError';
import { withTypedName } from '@/utils/mealReviewDishes';
import type { MealType } from '@/utils/mealTypes';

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
    handleError(error, 'externalFoodLog.loadFoundationFoods');
  }

  return buildFoodLogInstructions({ language, foundationFoods });
}

export type ExternalFoodLogReview = {
  meals: FoodDayMeal[];
  skippedFoods: number;
  unresolvedNames: string[];
};

export type ExternalFoodLogReadResult =
  ({ ok: true } & ExternalFoodLogReview) | { ok: false; error: FoodLogParseError };

async function resolveMeal({ foods, mealName, ...meal }: FoodLogMeal) {
  const ingredients = toIngredients(foods);
  const resolved = ingredients.some((ingredient) => ingredient.foodId)
    ? await NutritionService.normalizeAiMealIngredients(ingredients)
    : ingredients;
  const { usable, unresolved } = partitionResolved(resolved);

  return {
    meal: {
      ...meal,
      mealName,
      ingredients: withTypedName(toTrackMealIngredients(usable), mealName),
    },
    unresolved,
  };
}

export async function readExternalFoodLog(
  text: string,
  onlyMealType: MealType
): Promise<ExternalFoodLogReadResult> {
  const parsed = parseFoodLogText(text);
  if (!parsed.ok) {
    return parsed;
  }

  const resolvedMeals = await Promise.all(parsed.log.meals.map(resolveMeal));
  const meals = resolvedMeals
    .map((resolved) => resolved.meal)
    .filter((meal) => meal.ingredients.length > 0);
  if (meals.length === 0) {
    return { ok: false, error: 'noFoods' };
  }

  return {
    ok: true,
    meals: meals.map((meal, index) => ({
      ...meal,
      key: String(index),
      mealType: foodDayMealType(
        meal.mealType,
        meal.time,
        meals.length === 1 ? onlyMealType : 'other'
      ),
    })),
    skippedFoods: parsed.skippedFoods,
    unresolvedNames: resolvedMeals.flatMap((resolved) =>
      resolved.unresolved.map((ingredient) => ingredient.name)
    ),
  };
}
