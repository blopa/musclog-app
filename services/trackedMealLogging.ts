import { randomUUID } from 'expo-crypto';

import type { MealType } from '@/database/models/NutritionLog';
import {
  NutritionService,
  type TrackedLogFood,
  type TrackedLogGroup,
} from '@/database/services/NutritionService';
import { type ReviewedFoods, rememberReviewPicks } from '@/services/reviewPicks';
import type { TrackMealIngredient } from '@/utils/coachAI';
import { sanitizeVolumeEntry } from '@/utils/foodAmountEntry';
import { roundToDecimalPlaces } from '@/utils/roundDecimal';

type DiaryRow = TrackedLogFood & Pick<TrackMealIngredient, 'mealId' | 'item'>;

function roundedRow(item: TrackMealIngredient): DiaryRow {
  const entered = sanitizeVolumeEntry(item.volume);
  const volume = sanitizeVolumeEntry(
    entered?.enteredAmount === undefined
      ? entered
      : { ...entered, enteredAmount: roundToDecimalPlaces(entered.enteredAmount, 6) }
  );

  return {
    name: item.name,
    calories: roundToDecimalPlaces(item.kcal, 2),
    protein: roundToDecimalPlaces(item.protein, 2),
    carbs: roundToDecimalPlaces(item.carbs, 2),
    fat: roundToDecimalPlaces(item.fat, 2),
    fiber: roundToDecimalPlaces(item.fiber ?? 0, 2),
    grams: item.grams > 0 ? roundToDecimalPlaces(item.grams, 1) : 1,
    foodId: item.foodId,
    volume,
    mealId: item.mealId,
    item: item.item,
  };
}

const foodOf = ({ mealId: _, item: __, ...food }: DiaryRow): TrackedLogFood => food;

function dishGroups(
  rows: readonly DiaryRow[],
  mealName: string | undefined,
  imageUrl: string | undefined
): { groups: TrackedLogGroup[]; usedImage: boolean } {
  const dishes = new Map<number | undefined, DiaryRow[]>();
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

export type TrackedMealEntry = ReviewedFoods & {
  mealType: MealType;
  mealName?: string;
  consumedTime?: Date;
};

export type TrackedMeal = TrackedMealEntry & { date: Date };

const mealGroups = (
  { ingredients, mealName }: Pick<TrackedMealEntry, 'ingredients' | 'mealName'>,
  imageUrl?: string
) => dishGroups(ingredients.map(roundedRow), mealName, imageUrl);

export async function logTrackedMeals(
  date: Date,
  meals: readonly TrackedMealEntry[]
): Promise<void> {
  await NutritionService.logTrackedEntries(
    date,
    meals.map((meal) => ({
      groups: mealGroups(meal).groups,
      mealType: meal.mealType,
      consumedTime: meal.consumedTime,
    }))
  );
  await rememberReviewPicks(meals);
}

export async function logTrackedMeal({
  date,
  imageUrl,
  ...meal
}: TrackedMeal & { imageUrl?: string }): Promise<{ usedImage: boolean }> {
  const { groups, usedImage } = mealGroups(meal, imageUrl);
  await NutritionService.logTrackedEntries(date, [
    { groups, mealType: meal.mealType, consumedTime: meal.consumedTime },
  ]);
  await rememberReviewPicks([meal]);

  return { usedImage };
}
