import { progressionRules } from '@/utils/rules/progression';
import type {
  ConsistencyStatus,
  GoalVerdict,
  OneRmStatus,
  TrainingDecision,
  TrainingReason,
} from '@/utils/trainingWeekDecision';

export const MIN_RATED_SETS = progressionRules.weeklyTraining.minRatedSets;
export const GRINDING_AVERAGE_RIR = progressionRules.weeklyTraining.grindingAverageRir;
export const MIN_DELOADED_EXERCISES = progressionRules.weeklyTraining.minDeloadedExercises;
export const LIGHTER_WEEK_INTERVAL = progressionRules.weeklyTraining.lighterWeekInterval;
export const LIGHTER_WEEK_TARGET_RIR = progressionRules.weeklyTraining.lighterWeekTargetRir;
const DISRUPTED_SHARE = progressionRules.weeklyTraining.disruptedShare;

export const lighterSetCount = (workingSets: number): number =>
  workingSets <= 0 ? 0 : Math.max(1, Math.round((workingSets * 2) / 3));

export function consistencyStatus(done: number, target: number): ConsistencyStatus {
  if (done > target) {
    return 'exceeded';
  }

  return done === target ? 'met' : 'missed';
}

export type GoalProjectionInput = {
  status:
    | 'on_track'
    | 'stalling'
    | 'declining'
    | 'achieved'
    | 'ready_to_achieve'
    | 'insufficient_data'
    | 'no_history';
  projectedDate: Date | null;
};

export function oneRmStatus(
  projection: GoalProjectionInput,
  targetDate?: string | null
): OneRmStatus {
  switch (projection.status) {
    case 'achieved':
    case 'ready_to_achieve':
      return 'reached';
    case 'stalling':
      return 'stalling';
    case 'declining':
      return 'declining';
    case 'insufficient_data':
    case 'no_history':
      return 'notEnoughData';
    case 'on_track': {
      const deadline = targetDate ? Date.parse(targetDate) : NaN;
      return projection.projectedDate &&
        Number.isFinite(deadline) &&
        projection.projectedDate.getTime() > deadline
        ? 'behind'
        : 'onPace';
    }
  }
}

export type ConsistencyGoalInput = { goalId: string; target: number };
export type OneRmGoalInput = {
  goalId: string;
  exerciseId: string;
  exerciseName: string;
  targetDate?: string | null;
  projection: GoalProjectionInput | null;
};

export function goalVerdicts(input: {
  workoutsThisWeek: number;
  consistency: ConsistencyGoalInput | null;
  oneRm: OneRmGoalInput[];
}): GoalVerdict[] {
  const verdicts: GoalVerdict[] = [];
  if (input.consistency) {
    verdicts.push({
      kind: 'consistency',
      goalId: input.consistency.goalId,
      target: input.consistency.target,
      done: input.workoutsThisWeek,
      status: consistencyStatus(input.workoutsThisWeek, input.consistency.target),
    });
  }

  for (const goal of input.oneRm) {
    verdicts.push({
      kind: '1rm',
      goalId: goal.goalId,
      exerciseId: goal.exerciseId,
      exerciseName: goal.exerciseName,
      status: goal.projection ? oneRmStatus(goal.projection, goal.targetDate) : 'notEnoughData',
      projectedDate: goal.projection?.projectedDate?.getTime() ?? null,
    });
  }

  return verdicts;
}

export type TrainingEvidence = {
  workoutsThisWeek: number;
  everWorkout: boolean;
  deloadedExercises: number;
  ratedSets: number;
  averageRir: number | null;
  goals: GoalVerdict[];
  decidedWeeksSinceLighter: number;
};

export function recommendTrainingWeek(evidence: TrainingEvidence): {
  decision: TrainingDecision;
  reasons: TrainingReason[];
} {
  const reasons: TrainingReason[] = [];
  const stalled =
    evidence.deloadedExercises > 0 ||
    evidence.goals.some(
      (goal) => goal.kind === '1rm' && (goal.status === 'stalling' || goal.status === 'declining')
    );

  if (evidence.deloadedExercises >= MIN_DELOADED_EXERCISES) {
    reasons.push({ code: 'repeatedDeloads', count: evidence.deloadedExercises });
  }

  if (
    evidence.ratedSets >= MIN_RATED_SETS &&
    evidence.averageRir != null &&
    evidence.averageRir <= GRINDING_AVERAGE_RIR &&
    stalled
  ) {
    reasons.push({ code: 'lowReserveStalled' });
  }

  if (evidence.decidedWeeksSinceLighter >= LIGHTER_WEEK_INTERVAL) {
    reasons.push({ code: 'dueForLighter', count: evidence.decidedWeeksSinceLighter });
  }

  if (reasons.length) {
    return { decision: 'lighter', reasons };
  }

  if (evidence.everWorkout && evidence.workoutsThisWeek === 0) {
    return { decision: 'repeat', reasons: [{ code: 'noWorkouts' }] };
  }

  const consistency = evidence.goals.find((goal) => goal.kind === 'consistency');
  if (
    consistency?.kind === 'consistency' &&
    consistency.status === 'missed' &&
    consistency.done <= consistency.target * DISRUPTED_SHARE
  ) {
    return { decision: 'repeat', reasons: [{ code: 'missedConsistency' }] };
  }

  return { decision: 'progress', reasons: [{ code: 'onTrack' }] };
}

export type ConsistencySuggestion = { kind: 'lower' | 'raise'; to: number };

export function consistencySuggestion(
  thisWeek: number,
  previousWeek: number,
  target: number
): ConsistencySuggestion | null {
  if (thisWeek < target && previousWeek < target) {
    const to = Math.max(1, Math.max(thisWeek, previousWeek));
    return to < target ? { kind: 'lower', to } : null;
  }

  if (thisWeek > target && previousWeek > target) {
    const to = Math.min(7, target + 1);
    return to > target ? { kind: 'raise', to } : null;
  }

  return null;
}

export const isSelfInitiatedDeload = (
  explanation: { cause: string; source?: string } | null | undefined
): boolean => explanation?.cause === 'deload' && explanation.source === undefined;

export function decidedWeeksSinceLighter(
  reviews: readonly { periodEnd: number; trainingDecision?: string | null }[],
  restartedAt: number | null = null
): number {
  const seen = new Set<number>();
  for (const row of reviews) {
    if (restartedAt !== null && row.periodEnd <= restartedAt) {
      break;
    }

    if (!row.trainingDecision || seen.has(row.periodEnd)) {
      continue;
    }

    if (row.trainingDecision === 'lighter') {
      break;
    }

    seen.add(row.periodEnd);
  }

  return seen.size;
}
