import type { TrackedMeal } from '@/utils/coachNutritionTypes';

export function mealTypeForHour(hour: number): TrackedMeal['mealType'] {
  if (hour >= 5 && hour < 11) {
    return 'breakfast';
  }

  if (hour >= 11 && hour < 15) {
    return 'lunch';
  }

  return hour >= 15 && hour < 22 ? 'dinner' : 'snack';
}
