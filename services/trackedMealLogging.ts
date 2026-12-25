import { randomUUID } from 'expo-crypto';

import type { MealType } from '@/database/models/NutritionLog';
import {
  NutritionService,
  type TrackedLogFood,
  type TrackedLogGroup,
} from '@/database/services/NutritionService';
import type { TrackMealIngredient } from '@/utils/coachAI';
import { sanitizeVolumeEntry } from '@/utils/foodAmountEntry';
import { roundToDecimalPlaces } from '@/utils/roundDecimal';

type ScaledRow = TrackedLogFood & Pick<TrackMealIngredient, 'mealId' | 'item'>;

function scaledRow(item: TrackMealIngredient, scale: number): ScaledRow {
  const grams = item.grams * scale;
  const entered = sanitizeVolumeEntry(item.volume);
  const volume = sanitizeVolumeEntry(
    entered?.enteredAmount === undefined
      ? entered
      : { ...entered, enteredAmount: roundToDecimalPlaces(entered.enteredAmount * scale, 6) }
  );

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
    volume,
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

export type TrackedMealEntry = {
  ingredients: readonly TrackMealIngredient[];
  mealType: MealType;
  mealName?: string;
  consumedTime?: Date;
};

function mealGroups(
  ingredients: readonly TrackMealIngredient[],
  scale: number,
  mealName: string | undefined,
  imageUrl?: string
) {
  return dishGroups(
    ingredients.map((item) => scaledRow(item, scale)),
    mealName,
    imageUrl
  );
}

export async function logTrackedMeals(
  date: Date,
  meals: readonly TrackedMealEntry[]
): Promise<void> {
  await NutritionService.logTrackedEntries(
    date,
    meals.map(({ ingredients, mealType, mealName, consumedTime }) => ({
      groups: mealGroups(ingredients, 1, mealName).groups,
      mealType,
      consumedTime,
    }))
  );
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

  const { groups, usedImage } = mealGroups(ingredients, scale, mealName, imageUrl);
  await NutritionService.logTrackedGroups(groups, date, mealType, { consumedTime });

  return { usedImage };
}
