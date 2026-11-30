import { randomUUID } from 'expo-crypto';

import type { MealType } from '@/database/models/NutritionLog';
import { NutritionService } from '@/database/services/NutritionService';
import type { TrackMealIngredient } from '@/utils/coachAI';
import { roundToDecimalPlaces } from '@/utils/roundDecimal';

export async function logTrackedMeal(params: {
  ingredients: readonly TrackMealIngredient[];
  date: Date;
  mealType: MealType;
  portionGrams: number;
  mealName?: string;
  imageUrl?: string;
  consumedTime?: Date;
}): Promise<void> {
  const { ingredients, date, mealType, portionGrams, mealName, imageUrl, consumedTime } = params;
  const baseTotalGrams = ingredients.reduce((sum, item) => sum + item.grams, 0);
  const safeBase = baseTotalGrams > 0 ? baseTotalGrams : 1;
  const scale = portionGrams / safeBase;

  const scaled = ingredients.map((item) => {
    const scaledGramsRaw = item.grams * scale;
    const scaledGrams = scaledGramsRaw > 0 ? roundToDecimalPlaces(scaledGramsRaw, 1) : 1;

    return {
      name: item.name,
      // Rounded to 2 dp: scaling leaves float noise (0.4 × 1.5 = 0.6000000000000001) in the diary.
      calories: roundToDecimalPlaces(item.kcal * scale, 2),
      protein: roundToDecimalPlaces(item.protein * scale, 2),
      carbs: roundToDecimalPlaces(item.carbs * scale, 2),
      fat: roundToDecimalPlaces(item.fat * scale, 2),
      fiber: roundToDecimalPlaces((item.fiber ?? 0) * scale, 2),
      grams: scaledGrams,
      foodId: item.foodId,
    };
  });

  if (scaled.length === 1) {
    const food = scaled[0];
    await NutritionService.logCustomMeal(
      {
        name: food.name,
        calories: food.calories,
        protein: food.protein,
        carbs: food.carbs,
        fat: food.fat,
        fiber: food.fiber,
        foodId: food.foodId,
        imageUrl: food.foodId ? undefined : imageUrl,
      },
      date,
      mealType,
      food.grams,
      { loggedMealName: mealName, consumedTime }
    );
    return;
  }

  await NutritionService.logCustomMealsBatch(scaled, date, mealType, {
    groupId: randomUUID(),
    loggedMealName: mealName,
    imageUrl,
    consumedTime,
  });
}
