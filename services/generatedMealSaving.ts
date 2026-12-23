import type Meal from '@/database/models/Meal';
import { FoodService } from '@/database/services/FoodService';
import { MealService } from '@/database/services/MealService';
import { aiIngredientMacrosPer100g } from '@/utils/carbsConvention';
import type { TrackMealIngredient } from '@/utils/coachAI';
import { copyImageToDocumentDirectory, deleteFoodImage } from '@/utils/file';
import { sanitizeVolumeEntry } from '@/utils/foodAmountEntry';
import { roundToDecimalPlaces } from '@/utils/roundDecimal';

async function mealFoodItem(ingredient: TrackMealIngredient) {
  const volume = sanitizeVolumeEntry(ingredient);
  const volumeFields = {
    ...(volume.enteredUnit && volume.enteredAmount !== undefined
      ? { enteredUnit: volume.enteredUnit, enteredAmount: volume.enteredAmount }
      : {}),
    ...(volume.gramsPerMl !== undefined ? { gramsPerMl: volume.gramsPerMl } : {}),
  };

  if (ingredient.foodId) {
    return { foodId: ingredient.foodId, amount: ingredient.grams, ...volumeFields };
  }

  const macros = aiIngredientMacrosPer100g(ingredient);
  const food = await FoodService.createCustomFood(ingredient.name, {
    calories: roundToDecimalPlaces(macros.calories),
    protein: roundToDecimalPlaces(macros.protein),
    carbs: roundToDecimalPlaces(macros.carbs),
    fat: roundToDecimalPlaces(macros.fat),
    fiber: roundToDecimalPlaces(macros.fiber),
  });

  return { foodId: food.id, amount: ingredient.grams, ...volumeFields };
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
    return await MealService.createMealFromFoods(name, foodItems, description, true, undefined, {
      imageUrl,
    });
  } catch (error) {
    if (imageUrl) {
      await deleteFoodImage(imageUrl);
    }

    throw error;
  }
}
