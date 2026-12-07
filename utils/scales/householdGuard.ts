import type { NutritionRules } from '@/utils/rules/nutrition';
import type { ScaleReadingStatus } from '@/utils/scales/types';

export type ScaleRules = NutritionRules['scale'];

export interface LatestSavedWeight {
  weightKg: number;
  measuredAt: number;
}

export interface HouseholdCheck {
  farFromLast: boolean;
  deltaKg: number;
  thresholdKg: number;
}

const MS_PER_DAY = 86_400_000;

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function householdCheck(
  input: { weightKg: number; measuredAt: number; latest: LatestSavedWeight | null },
  rules: ScaleRules
): HouseholdCheck | null {
  const { latest } = input;
  if (!latest) {
    return null;
  }

  const daysSince = Math.max(0, Math.abs(input.measuredAt - latest.measuredAt) / MS_PER_DAY);
  const { deltaKg: baseDeltaKg, deltaShare, weeklyGrowthKg, maxDeltaKg } = rules.household;
  const deltaKg = round3(Math.abs(input.weightKg - latest.weightKg));
  const thresholdKg = round3(
    Math.min(
      maxDeltaKg,
      Math.max(baseDeltaKg, deltaShare * latest.weightKg) + (weeklyGrowthKg * daysSince) / 7
    )
  );

  return { farFromLast: deltaKg > thresholdKg, deltaKg, thresholdKg };
}

export function isPurgeDue(
  row: { status: ScaleReadingStatus; measuredAt: number },
  now: number,
  rules: ScaleRules
): boolean {
  if (row.status === 'saved') {
    return false;
  }

  return now - row.measuredAt >= rules.household.pendingPurgeDays * MS_PER_DAY;
}
