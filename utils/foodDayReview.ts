import { clockTime, localDayStartMs } from '@/utils/calendarDate';
import type { TrackMealIngredient } from '@/utils/coachNutritionTypes';
import { foodDayDateTime, foodTodayMs } from '@/utils/foodDay';
import { mealTypeForHour } from '@/utils/mealTypeForHour';
import type { MealType } from '@/utils/mealTypes';
import { nutritionRules } from '@/utils/rules/nutrition';

export type FoodDayMeal = {
  key: string;
  mealType: MealType;
  mealName?: string;
  time?: string;
  ingredients: TrackMealIngredient[];
  changedRows?: number[];
};

function timeOnDay(day: Date, hours: number, minutes: number): Date {
  return foodDayDateTime(day, new Date(2000, 0, 1, hours, minutes));
}

export function foodDayMealType(
  mealType: MealType | undefined,
  time?: string,
  fallback: MealType = 'other'
): MealType {
  if (mealType) {
    return mealType;
  }

  return time ? mealTypeForHour(Number(time.split(':')[0])) : fallback;
}

export function statedMealTime(day: Date, time: string): Date {
  const [hours, minutes] = time.split(':').map(Number);

  return timeOnDay(day, hours, minutes);
}

export function foodDayMealTime(
  meal: Pick<FoodDayMeal, 'mealType' | 'time'>,
  day: Date,
  now: Date = new Date()
): Date {
  if (meal.time) {
    return statedMealTime(day, meal.time);
  }

  const typical = timeOnDay(day, nutritionRules.mealTypeInference.typicalHours[meal.mealType], 0);
  const isToday = localDayStartMs(day) === foodTodayMs(now);

  return isToday && typical > now ? now : typical;
}

export function editedMealTime(
  meal: Pick<FoodDayMeal, 'mealType' | 'time'>,
  shown: Date,
  edited: { mealType: MealType; time: Date }
): string | undefined {
  const changed = edited.mealType !== meal.mealType || clockTime(edited.time) !== clockTime(shown);

  return changed ? clockTime(edited.time) : meal.time;
}
