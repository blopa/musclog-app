import { trainingRules } from '@/utils/rules/training';
import { bestEstimated1RmKg } from '@/utils/strengthLevel';
import type { TrainingBalanceLiftsPart, TrainingBalanceSet } from '@/utils/trainingBalance/types';

function byExercise(sets: readonly TrainingBalanceSet[]): Map<string, TrainingBalanceSet[]> {
  const grouped = new Map<string, TrainingBalanceSet[]>();
  for (const set of sets) {
    const list = grouped.get(set.exerciseId);
    if (list) {
      list.push(set);
    } else {
      grouped.set(set.exerciseId, [set]);
    }
  }

  return grouped;
}

function bestUnloadedReps(sets: readonly TrainingBalanceSet[]): number | null {
  const reps = sets.filter((set) => set.weightKg <= 0 && set.reps > 0).map((set) => set.reps);

  return reps.length > 0 ? Math.max(...reps) : null;
}

function liftRatio(
  current: readonly TrainingBalanceSet[],
  baseline: readonly TrainingBalanceSet[]
): number | null {
  if (current[0]?.equipmentType === 'bodyweight') {
    const now = bestUnloadedReps(current);
    const before = bestUnloadedReps(baseline);
    if (now !== null && before !== null) {
      return now / before;
    }

    return null;
  }

  const { maxReps } = trainingRules.trainingBalance.lifts;
  const now = bestEstimated1RmKg(current, maxReps);
  const before = bestEstimated1RmKg(baseline, maxReps);

  return now !== null && before !== null ? now / before : null;
}

function creditFor(ratio: number, allowance: number): number {
  const { fullRatio, zeroRatio } = trainingRules.trainingBalance.lifts;

  return Math.min(1, Math.max(0, (ratio + allowance - zeroRatio) / (fullRatio - zeroRatio)));
}

export function compareLifts(
  current: readonly TrainingBalanceSet[],
  baseline: readonly TrainingBalanceSet[],
  easedForCut: boolean
): TrainingBalanceLiftsPart {
  const { points: maxPoints, minComparable, cutAllowance } = trainingRules.trainingBalance.lifts;
  const allowance = easedForCut ? cutAllowance : 0;
  const earlier = byExercise(baseline);
  const credits: number[] = [];

  for (const [exerciseId, sets] of byExercise(current)) {
    const previous = earlier.get(exerciseId);
    if (!previous) {
      continue;
    }

    const ratio = liftRatio(sets, previous);
    if (ratio !== null) {
      credits.push(creditFor(ratio, allowance));
    }
  }

  if (credits.length < minComparable) {
    return { id: 'lifts', known: false, maxPoints, earnedPoints: null };
  }

  const total = credits.reduce((sum, credit) => sum + credit, 0);

  return {
    id: 'lifts',
    known: true,
    maxPoints,
    earnedPoints: (total / credits.length) * maxPoints,
    compared: credits.length,
    holding: credits.filter((credit) => credit >= 1).length,
    easedForCut,
  };
}
