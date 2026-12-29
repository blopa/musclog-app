import type { EatingPhase } from '@/database/models/NutritionGoal';
import type { FitnessGoal, WeightGoal } from '@/database/models/User';
import type { TimeWindow } from '@/utils/trainingBalance/types';

export type CutGoal = {
  eatingPhase: EatingPhase;
  createdAt: number;
  effectiveUntil?: number | null;
};

export type CutProfile = {
  fitnessGoal?: FitnessGoal | null;
  weightGoal?: WeightGoal | null;
};

export function resolveCutWindows(
  goals: readonly CutGoal[],
  profile: CutProfile | null,
  now: number
): TimeWindow[] {
  const until = now + 1;

  if (goals.length > 0) {
    return goals
      .filter((goal) => goal.eatingPhase === 'cut')
      .map((goal) => ({ from: goal.createdAt, until: goal.effectiveUntil ?? until }));
  }

  return profile?.weightGoal === 'lose' || profile?.fitnessGoal === 'weight_loss'
    ? [{ from: 0, until }]
    : [];
}
