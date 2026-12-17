import { randomUUID } from 'expo-crypto';

import type { MealType } from '@/database/models/NutritionLog';
import {
  NutritionService,
  type TrackedLogFood,
  type TrackedLogGroup,
} from '@/database/services/NutritionService';
import type { TrackMealIngredient } from '@/utils/coachAI';
import { roundToDecimalPlaces } from '@/utils/roundDecimal';

type ScaledRow = TrackedLogFood & Pick<TrackMealIngredient, 'mealId' | 'item'>;

function scaledRow(item: TrackMealIngredient, scale: number): ScaledRow {
  const grams = item.grams * scale;

  return {
    name: item.name,
    // Rounded to 2 dp: scaling leaves float noise (0.4 × 1.5 = 0.6000000000000001) in the diary.
    calories: roundToDecimalPlaces(item.kcal * scale, 2),
    protein: roundToDecimalPlaces(item.protein * scale, 2),
    carbs: roundToDecimalPlaces(item.carbs * scale, 2),
    fat: roundToDecimalPlaces(item.fat * scale, 2),
    fiber: roundToDecimalPlaces((item.fiber ?? 0) * scale, 2),
    grams: grams > 0 ? roundToDecimalPlaces(grams, 1) : 1,
    foodId: item.foodId,
    mealId: item.mealId,
    item: item.item,
  };
}

const foodOf = ({ mealId: _, item: __, ...food }: ScaledRow): TrackedLogFood => food;

function dishGroups(
  rows: readonly ScaledRow[],
  mealName: string | undefined,
  imageUrl: string | undefined
): { groups: TrackedLogGroup[]; usedImage: boolean } {
  const dishes = new Map<number | undefined, ScaledRow[]>();
  for (const row of rows) {
    const key = row.item?.index;
    dishes.set(key, [...(dishes.get(key) ?? []), row]);
  }

  let unusedImage = imageUrl;
  const groups = [...dishes.values()].flatMap((dish): TrackedLogGroup[] => {
    const meals = dish.flatMap((row): TrackedLogGroup[] =>
      row.mealId ? [{ kind: 'meal', mealId: row.mealId, grams: row.grams }] : []
    );
    const foods = dish.filter((row) => !row.mealId);
    if (foods.length === 0) {
      return meals;
    }

    const photo = foods.length > 1 || !foods[0].foodId ? unusedImage : undefined;
    if (photo) {
      unusedImage = undefined;
    }

    return [
      ...meals,
      {
        kind: 'foods',
        foods: foods.map(foodOf),
        ...(foods.length > 1
          ? { groupId: randomUUID(), loggedMealName: foods[0].item?.name ?? mealName }
          : {}),
        ...(photo ? { imageUrl: photo } : {}),
      },
    ];
  });

  return { groups, usedImage: imageUrl !== undefined && unusedImage === undefined };
}

export async function logTrackedMeal(params: {
  ingredients: readonly TrackMealIngredient[];
  date: Date;
  mealType: MealType;
  portionGrams: number;
  mealName?: string;
  imageUrl?: string;
  consumedTime?: Date;
}): Promise<{ usedImage: boolean }> {
  const { ingredients, date, mealType, portionGrams, mealName, imageUrl, consumedTime } = params;
  const baseTotalGrams = ingredients.reduce((sum, item) => sum + item.grams, 0);
  const safeBase = baseTotalGrams > 0 ? baseTotalGrams : 1;
  const scale = portionGrams / safeBase;
  const scaled = ingredients.map((item) => scaledRow(item, scale));

  if (scaled.some((row) => row.item || row.mealId)) {
    const { groups, usedImage } = dishGroups(scaled, mealName, imageUrl);
    await NutritionService.logTrackedGroups(groups, date, mealType, { consumedTime });

    return { usedImage };
  }

  if (scaled.length === 1) {
    const food = foodOf(scaled[0]);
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
      { consumedTime }
    );

    return { usedImage: imageUrl !== undefined && !food.foodId };
  }

  await NutritionService.logCustomMealsBatch(scaled.map(foodOf), date, mealType, {
    groupId: randomUUID(),
    loggedMealName: mealName,
    imageUrl,
    consumedTime,
  });

  return { usedImage: imageUrl !== undefined };
}
