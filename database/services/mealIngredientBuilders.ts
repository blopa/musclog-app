import type Food from '@/database/models/Food';
import type Meal from '@/database/models/Meal';
import { resolveMeals } from '@/database/services/mealResolution';
import type { VolumeEntry } from '@/utils/foodVolume';
import {
  createIngredientLocalId,
  type FoodIngredient,
  foodIngredient,
  type SubrecipeIngredient,
  subrecipeIngredient,
} from '@/utils/mealIngredients';
import { scaleMealNutrients, ZERO_MEAL_NUTRIENTS } from '@/utils/recipeGraph';

export async function buildIngredientFromFood(
  food: Food,
  amount: number,
  fallbackName: string,
  volume?: VolumeEntry
): Promise<FoodIngredient> {
  const isPerServing = food.resolvedNutritionBasis === 'per_serving';
  const nutrients = isPerServing
    ? food.getNutrientsForServingCount(amount)
    : food.getNutrientsForAmount(amount);
  const referenceGrams = isPerServing ? amount * (await food.getBaseGramWeight()) : amount;

  return foodIngredient({
    localId: createIngredientLocalId(food.id),
    foodId: food.id,
    food,
    fallbackName,
    amount,
    referenceGrams,
    volume,
    nutrients,
    micros: nutrients.micros,
  });
}

export async function buildIngredientFromRecipe(
  meal: Meal,
  amountGrams: number
): Promise<SubrecipeIngredient> {
  const resolved = (await resolveMeals([meal.id])).get(meal.id);
  const referenceGrams = resolved?.referenceGrams ?? 0;
  const scale = referenceGrams > 0 ? amountGrams / referenceGrams : 0;

  return subrecipeIngredient({
    localId: createIngredientLocalId(meal.id),
    subrecipeMealId: meal.id,
    recipe: meal,
    fallbackName: '',
    isDeleted: false,
    amountGrams,
    recipeReferenceGrams: referenceGrams,
    nutrients: scaleMealNutrients(resolved?.totalNutrients ?? ZERO_MEAL_NUTRIENTS, scale),
  });
}
