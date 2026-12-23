import {
  bmiFromWeightAndHeightM,
  ffmiFromWeightHeightAndBodyFat,
} from '@/utils/nutritionCalculator';

export type DynamicNutritionGoalShape = {
  isDynamic?: boolean | null;
  targetWeight?: number | null;
  targetDate?: number | null;
};

export function normalizeNutritionGoalTargetWeight(
  targetWeight: number | null | undefined
): number | null {
  return typeof targetWeight === 'number' && targetWeight > 0 ? targetWeight : null;
}

export function isDynamicNutritionGoalValid(
  goal: DynamicNutritionGoalShape | null | undefined
): boolean {
  if (!goal?.isDynamic) {
    return true;
  }

  return normalizeNutritionGoalTargetWeight(goal.targetWeight) != null && goal.targetDate != null;
}

export function goalBodyIndexes(
  goal: {
    targetWeight?: number | null;
    targetBodyFat?: number | null;
    targetBmi?: number | null;
    targetFfmi?: number | null;
  },
  heightCm: number | null | undefined
): { bmi: number | null; ffmi: number | null } {
  const weightKg = normalizeNutritionGoalTargetWeight(goal.targetWeight);
  const bmi = goal.targetBmi ?? null;
  const ffmi = goal.targetFfmi ?? null;
  if (weightKg === null || !heightCm) {
    return { bmi, ffmi };
  }

  const heightM = heightCm / 100;

  return {
    bmi: bmi === null ? null : bmiFromWeightAndHeightM(weightKg, heightM),
    ffmi:
      ffmi === null || !goal.targetBodyFat
        ? ffmi
        : ffmiFromWeightHeightAndBodyFat(weightKg, heightM, goal.targetBodyFat),
  };
}
