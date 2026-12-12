import type NutritionGoal from '@/database/models/NutritionGoal';

export function foodReviewCardSlot({
  isScreenLoading,
  isReviewDue,
  nutritionGoal,
  hasNoFood,
  isFastedDay,
}: {
  isScreenLoading: boolean;
  isReviewDue: boolean;
  nutritionGoal: NutritionGoal | null;
  hasNoFood: boolean;
  isFastedDay: boolean;
}): 'top' | 'belowSummary' | null {
  if (isScreenLoading) {
    return null;
  }

  if (hasNoFood || isFastedDay) {
    return 'top';
  }

  return isReviewDue || !nutritionGoal ? 'belowSummary' : null;
}
