import type { MealType } from '@/database/models/NutritionLog';
import type { TrackedMeal } from '@/utils/coachNutritionTypes';

import { mealTypeForHour } from './mealTypeForHour';
import { nutritionRules } from './rules/nutrition';

export type TrackedLog = { type: MealType; createdAt: number };

let lastTracked: TrackedLog | null = null;

export function rememberTrackedLogs(newestFirst: readonly TrackedLog[]): void {
  const [newest] = newestFirst;
  const isOneMeal = newestFirst.every(
    (log) => log.createdAt !== newest.createdAt || log.type === newest.type
  );

  lastTracked = newest && isOneMeal ? { type: newest.type, createdAt: newest.createdAt } : null;
}

function recentlyTrackedMealType(now: Date): MealType | null {
  if (!lastTracked) {
    return null;
  }

  const age = now.getTime() - lastTracked.createdAt;
  const window = nutritionRules.mealTypeInference.recentLogWindowMinutes * 60_000;

  return age <= window ? lastTracked.type : null;
}

export function defaultMealType(now: Date = new Date()): MealType {
  return recentlyTrackedMealType(now) ?? mealTypeForHour(now.getHours());
}

export function defaultTrackedMealType(now: Date = new Date()): TrackedMeal['mealType'] {
  const recent = recentlyTrackedMealType(now);

  return recent && recent !== 'other' ? recent : mealTypeForHour(now.getHours());
}
