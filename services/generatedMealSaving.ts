import { roundToDecimalPlaces } from 'platework/src/utils/roundDecimal';

import type Meal from '@/database/models/Meal';
import { FoodService } from '@/database/services/FoodService';
import { MealService } from '@/database/services/MealService';
import { estimateNutrientsLater } from '@/services/nutrientFollowUp';
import { aiIngredientMacrosPer100g } from '@/utils/carbsConvention';
import type { TrackMealIngredient } from '@/utils/coachNutritionTypes';
import { copyImageToDocumentDirectory, deleteFoodImage } from '@/utils/file';

async function mealFoodItem(ingredient: TrackMealIngredient) {
  if (ingredient.foodId) {
    return { foodId: ingredient.foodId, amount: ingredient.grams, volume: ingredient.volume };
  }

  const macros = aiIngredientMacrosPer100g(ingredient);
  const food = await FoodService.createCustomFood(
    ingredient.name,
    {
      calories: roundToDecimalPlaces(macros.calories),
      protein: roundToDecimalPlaces(macros.protein),
      carbs: roundToDecimalPlaces(macros.carbs),
      fat: roundToDecimalPlaces(macros.fat),
      fiber: roundToDecimalPlaces(macros.fiber),
      micros: ingredient.microsPer100g,
    },
    undefined,
    undefined,
    undefined,
    undefined,
    { isAiGenerated: true }
  );

  return { foodId: food.id, amount: ingredient.grams, volume: ingredient.volume };
}

export async function saveGeneratedMeal({
  name,
  description,
  ingredients,
  photoUri,
}: {
  name: string;
  description: string;
  ingredients: readonly TrackMealIngredient[];
  photoUri?: string;
}): Promise<Meal> {
  const foodItems = await Promise.all(ingredients.map(mealFoodItem));
  const imageUrl = photoUri
    ? await copyImageToDocumentDirectory(photoUri).catch(() => undefined)
    : undefined;

  try {
    const meal = await MealService.createMealFromFoods(
      name,
      foodItems,
      description,
      true,
      undefined,
      { imageUrl }
    );
    estimateNutrientsLater(foodItems.map(({ foodId }) => ({ foodId })));

    return meal;
  } catch (error) {
    if (imageUrl) {
      await deleteFoodImage(imageUrl);
    }

    throw error;
  }
}
