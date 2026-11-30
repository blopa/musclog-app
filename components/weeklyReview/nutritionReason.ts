import type { WeeklyNutritionRecommendation } from '@/database/services/WeeklyReviewService';

export const LARGE_CHANGE_SHARE = 0.15;

export type NutritionReason =
  | { key: 'weeklyReview.collectData' }
  | { key: 'weeklyReview.reasonEmpirical'; expenditure: number; trendChangeKg: number }
  | { key: 'weeklyReview.reasonEmpiricalNoTrend'; expenditure: number }
  | { key: 'weeklyReview.reasonBaseline'; expenditure: number }
  | { key: 'weeklyReview.empiricalReason' }
  | { key: 'weeklyReview.baselineReason' };

export function nutritionReason(
  recommendation: WeeklyNutritionRecommendation | null | undefined
): NutritionReason {
  if (!recommendation?.canApply) {
    return { key: 'weeklyReview.collectData' };
  }

  const { expenditure, trendChangeKg, usedEmpiricalData } = recommendation;
  if (expenditure == null || !Number.isFinite(expenditure)) {
    return {
      key: usedEmpiricalData ? 'weeklyReview.empiricalReason' : 'weeklyReview.baselineReason',
    };
  }

  if (!usedEmpiricalData) {
    return { key: 'weeklyReview.reasonBaseline', expenditure };
  }

  return trendChangeKg != null && Number.isFinite(trendChangeKg)
    ? { key: 'weeklyReview.reasonEmpirical', expenditure, trendChangeKg }
    : { key: 'weeklyReview.reasonEmpiricalNoTrend', expenditure };
}

export function calorieChangeShare(current: number, recommended: number): number {
  return current > 0 ? Math.abs(recommended - current) / current : 0;
}

export function isLargeCalorieChange(current: number, recommended: number): boolean {
  return calorieChangeShare(current, recommended) >= LARGE_CHANGE_SHARE;
}

export function isBelowCalorieFloor(
  recommendation: WeeklyNutritionRecommendation | null | undefined
): boolean {
  return (
    !!recommendation?.minimumCaloriesDisabled &&
    recommendation.minimumCalories != null &&
    recommendation.targets.totalCalories < recommendation.minimumCalories
  );
}
