import type { ProgressionMode } from '@/constants/settings';
import { progressionRules } from '@/utils/rules/progression';

import type { ProgressionRule } from './progressionRuleSchema';
import { sameLoad, WEIGHT_EPSILON } from './sameLoad';
import {
  calculateAverage1RM,
  calculateRepsForTargetRIR,
  calculateWeightForTargetRIR,
} from './workoutCalculator';

export const DEFAULT_TARGET_REPS_IN_RESERVE = progressionRules.setAdjustment.targetRepsInReserve;

const WEIGHT_CARRY_OVER_EPSILON = 0.1;

const ADJUSTMENT_EPSILON = 1;

export type SetAdjustmentField = 'reps' | 'weight';

export type IntraSessionAdjustmentCause = 'carry_over' | 'target_rir' | 'backoff';

export type StartAdjustmentCause = 'progression' | 'deload' | 'repeat';

export type SetAdjustmentCause = IntraSessionAdjustmentCause | StartAdjustmentCause;

export type IntraSessionSetAdjustment =
  | {
      cause: 'carry_over' | 'target_rir';
      field: SetAdjustmentField;
      from: number;
      to: number;
      estimatedOneRepMaxKg: number;
      targetRepsInReserve: number;
    }
  | {
      cause: 'backoff';
      field: 'weight';
      from: number;
      to: number;
      topSetKg: number;
      percent: number;
    };

export type StartRuleDetail =
  | {
      kind: 'range';
      outcome: 'add_weight' | 'add_reps' | 'hold' | 'deload';
      repMin: number;
      repMax: number;
    }
  | {
      kind: 'linear';
      outcome: 'add_weight' | 'hold' | 'deload';
      reps: number;
      failures: number;
      failuresBeforeDeload: number;
      deloadPercent: number;
    }
  | { kind: 'backoff'; topSetKg: number; percent: number }
  | {
      kind: 'percentage';
      trainingMaxKg: number;
      percent: number;
      raised: boolean;
      lowered?: { failures: number; resetPercent: number };
    }
  | { kind: 'ceiling'; ceiling: number };

export type StartSetAdjustment = {
  cause: StartAdjustmentCause;
  field: SetAdjustmentField;
  from: number;
  to: number;
  plan: { weightKg: number; reps: number };
  last: { weightKg: number; reps: number; averageRepsInReserve: number };
  now: { weightKg: number; reps: number };
  rule?: StartRuleDetail;
  source?: 'weekly_review' | 'comeback';
  comeback?: { week: number; percent: number; targetRir: number };
};

const START_SOURCES: readonly string[] = ['weekly_review', 'comeback'];

export type SetAdjustment = IntraSessionSetAdjustment | StartSetAdjustment;

export function isStartAdjustment(adjustment: SetAdjustment): adjustment is StartSetAdjustment {
  return (
    adjustment.cause === 'progression' ||
    adjustment.cause === 'deload' ||
    adjustment.cause === 'repeat'
  );
}

export function adjustedFields(adjustment: SetAdjustment | null | undefined): {
  weight: boolean;
  reps: boolean;
} {
  if (!adjustment || adjustment.cause === 'carry_over') {
    return { weight: false, reps: false };
  }

  if (isStartAdjustment(adjustment)) {
    return {
      weight: !sameLoad(adjustment.plan.weightKg, adjustment.now.weightKg),
      reps: adjustment.plan.reps !== adjustment.now.reps,
    };
  }

  return { weight: adjustment.field === 'weight', reps: adjustment.field === 'reps' };
}

const START_CAUSES: readonly string[] = ['progression', 'deload', 'repeat'];
const finite = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

function isStartRuleDetail(value: any): value is StartRuleDetail {
  switch (value?.kind) {
    case 'range':
      return (
        ['add_weight', 'add_reps', 'hold', 'deload'].includes(value.outcome) &&
        finite(value.repMin) &&
        finite(value.repMax)
      );
    case 'linear':
      return (
        ['add_weight', 'hold', 'deload'].includes(value.outcome) &&
        finite(value.reps) &&
        finite(value.failures) &&
        finite(value.failuresBeforeDeload) &&
        finite(value.deloadPercent)
      );
    case 'backoff':
      return finite(value.topSetKg) && finite(value.percent);
    case 'percentage':
      return (
        finite(value.trainingMaxKg) &&
        finite(value.percent) &&
        typeof value.raised === 'boolean' &&
        (value.lowered === undefined ||
          (finite(value.lowered?.failures) && finite(value.lowered?.resetPercent)))
      );
    case 'ceiling':
      return finite(value.ceiling);
    default:
      return false;
  }
}

export function parseStartAdjustment(raw: string | null | undefined): StartSetAdjustment | null {
  if (!raw) {
    return null;
  }

  let parsed: any;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  const valid =
    parsed &&
    START_CAUSES.includes(parsed.cause) &&
    (parsed.field === 'weight' || parsed.field === 'reps') &&
    finite(parsed.from) &&
    finite(parsed.to) &&
    finite(parsed.plan?.weightKg) &&
    finite(parsed.plan?.reps) &&
    finite(parsed.last?.weightKg) &&
    finite(parsed.last?.reps) &&
    finite(parsed.last?.averageRepsInReserve) &&
    finite(parsed.now?.weightKg) &&
    finite(parsed.now?.reps) &&
    (parsed.rule === undefined || isStartRuleDetail(parsed.rule));
  if (!valid) {
    return null;
  }

  if (parsed.source !== undefined && !START_SOURCES.includes(parsed.source)) {
    delete parsed.source;
  }

  if (
    parsed.comeback !== undefined &&
    (parsed.source !== 'comeback' ||
      !finite(parsed.comeback?.week) ||
      !finite(parsed.comeback?.percent))
  ) {
    delete parsed.comeback;
  }

  return parsed as StartSetAdjustment;
}

export const serializeStartAdjustment = (adjustment: StartSetAdjustment): string =>
  JSON.stringify(adjustment);

export const revertsToPlan = (adjustment: StartSetAdjustment): boolean =>
  adjustment.cause === 'repeat' ||
  adjustment.rule !== undefined ||
  adjustment.source === 'weekly_review' ||
  adjustment.source === 'comeback';

export function revertTargetFor(adjustment: StartSetAdjustment): {
  weightKg: number;
  reps: number;
} {
  return revertsToPlan(adjustment)
    ? { weightKg: adjustment.plan.weightKg, reps: adjustment.plan.reps }
    : { weightKg: adjustment.last.weightKg, reps: adjustment.last.reps };
}

export type IntraSessionAdjustmentInput = {
  previousSet: { weight: number; reps: number; repsInReserve: number; rirRecorded?: boolean };
  plannedSet: { weight: number; reps: number; repsInReserve: number };
  progressionMode: ProgressionMode;
  isBodyweight: boolean;
  bodyWeightKg: number;
  roundLoad?: (kg: number) => number;
  rule?: ProgressionRule | null;
  previousIsTopSet?: boolean;
};

export type IntraSessionAdjustment = {
  weight: number;
  reps: number;
  adjustment: IntraSessionSetAdjustment | null;
};

export function computeIntraSessionAdjustment({
  previousSet,
  plannedSet,
  progressionMode,
  isBodyweight,
  bodyWeightKg,
  roundLoad = Math.round,
  rule,
  previousIsTopSet = false,
}: IntraSessionAdjustmentInput): IntraSessionAdjustment {
  const plannedWeight = plannedSet.weight;
  const plannedReps = plannedSet.reps;

  if (rule?.type === 'top_set_backoff' && previousIsTopSet && previousSet.weight > 0) {
    const backoffWeight = roundLoad((previousSet.weight * rule.backoffPercent) / 100);
    return {
      weight: backoffWeight,
      reps: plannedReps,
      adjustment:
        Math.abs(backoffWeight - plannedWeight) >= WEIGHT_EPSILON
          ? {
              cause: 'backoff',
              field: 'weight',
              from: plannedWeight,
              to: backoffWeight,
              topSetKg: previousSet.weight,
              percent: rule.backoffPercent,
            }
          : null,
    };
  }

  const targetRepsInReserve =
    plannedSet.repsInReserve > 0 ? plannedSet.repsInReserve : DEFAULT_TARGET_REPS_IN_RESERVE;

  const estimatedOneRepMaxKg = calculateAverage1RM(
    previousSet.weight + (isBodyweight ? bodyWeightKg : 0),
    previousSet.reps,
    previousSet.repsInReserve
  );

  const previousWeight = previousSet.weight;
  const didCarryOver =
    previousWeight > 0 &&
    plannedWeight > 0 &&
    Math.abs(previousWeight - plannedWeight) >= WEIGHT_CARRY_OVER_EPSILON;
  const weight = didCarryOver ? previousWeight : plannedWeight;

  const reason = { estimatedOneRepMaxKg, targetRepsInReserve };

  if (rule || previousSet.rirRecorded === false) {
  } else if (progressionMode === 'weight_first') {
    const adjustedWeight = roundLoad(
      calculateWeightForTargetRIR(estimatedOneRepMaxKg, plannedReps, targetRepsInReserve)
    );

    if (Math.abs(adjustedWeight - weight) >= ADJUSTMENT_EPSILON) {
      return {
        weight: adjustedWeight,
        reps: plannedReps,
        adjustment: {
          ...reason,
          cause: 'target_rir',
          field: 'weight',
          from: plannedWeight,
          to: adjustedWeight,
        },
      };
    }
  } else {
    const adjustedReps = calculateRepsForTargetRIR(
      estimatedOneRepMaxKg,
      isBodyweight ? weight + bodyWeightKg : weight,
      targetRepsInReserve
    );

    if (Math.abs(adjustedReps - plannedReps) >= ADJUSTMENT_EPSILON) {
      return {
        weight,
        reps: adjustedReps,
        adjustment: {
          ...reason,
          cause: 'target_rir',
          field: 'reps',
          from: plannedReps,
          to: adjustedReps,
        },
      };
    }
  }

  if (didCarryOver) {
    return {
      weight,
      reps: plannedReps,
      adjustment: {
        ...reason,
        cause: 'carry_over',
        field: 'weight',
        from: plannedWeight,
        to: weight,
      },
    };
  }

  return { weight, reps: plannedReps, adjustment: null };
}
