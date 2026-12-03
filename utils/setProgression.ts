import type { ProgressionMode } from '@/constants/settings';
import { progressionRules } from '@/utils/rules/progression';

import { sameLoad, WEIGHT_EPSILON } from './sameLoad';
import {
  DEFAULT_TARGET_REPS_IN_RESERVE,
  type StartAdjustmentCause,
  type StartRuleDetail,
  type StartSetAdjustment,
} from './setAdjustment';

export interface LastWorkingSession {
  weightKg: number;
  reps: number;
  lowestReps?: number;
  complete?: boolean;
  averageRepsInReserve: number;
  failed?: boolean;
  rirRecorded?: boolean;
}

export interface StartTargetInput {
  last: LastWorkingSession;
  failedBefore?: boolean;
  missedPlanBefore?: boolean;
  planReps?: number;
  progressionMode: ProgressionMode;
  isCompound: boolean;
  incrementKg: number;
  roundLoad: (kg: number) => number;
  repCeiling?: number;
}

export interface StartTarget {
  weightKg: number;
  reps: number;
  kind: StartAdjustmentCause;
  rule?: StartRuleDetail;
}

const COMPOUND_BASE_REPS = progressionRules.setProgression.compoundBaseReps;
const ISOLATION_BASE_REPS = progressionRules.setProgression.isolationBaseReps;
const REP_RANGE_HALF_WIDTH = progressionRules.setProgression.repRangeHalfWidth;
const STRENGTH_PLAN_REPS = progressionRules.setProgression.strengthPlanReps;
const planRepHeadroom = (planReps: number) => (planReps <= STRENGTH_PLAN_REPS ? 1 : 2);
const MAX_LOAD_STEP_SHARE = progressionRules.setProgression.maxLoadStepShare;

export const loadStepIsUsable = (loadKg: number, incrementKg: number): boolean =>
  loadKg <= 0 || incrementKg <= loadKg * MAX_LOAD_STEP_SHARE;

const DELOAD_SHARE = progressionRules.setProgression.deloadShare;

const MAX_LOAD_STEPS_DOWN = 64;

type LoadSnap = { incrementKg: number; roundLoad: (kg: number) => number };

export function loadBelow(
  currentKg: number,
  targetKg: number,
  { incrementKg, roundLoad }: LoadSnap
) {
  const ceiling = Math.min(targetKg, currentKg);
  let load = roundLoad(Math.max(0, ceiling));
  for (let i = 0; i < MAX_LOAD_STEPS_DOWN && load > 0; i++) {
    if (load <= ceiling + WEIGHT_EPSILON && !sameLoad(load, currentKg)) {
      return load;
    }

    const next = roundLoad(Math.max(0, load - incrementKg));
    if (next >= load) {
      break;
    }

    load = next;
  }

  return load < currentKg && !sameLoad(load, currentKg) ? load : currentKg;
}

export const deloadedLoad = (loadKg: number, step: LoadSnap): number =>
  loadBelow(loadKg, loadKg - Math.max(step.incrementKg, loadKg * DELOAD_SHARE), step);

export const defaultRepsFor = (isCompound: boolean): number =>
  isCompound ? COMPOUND_BASE_REPS : ISOLATION_BASE_REPS;

export function repsFirstRange(
  isCompound: boolean,
  planReps?: number
): { minReps: number; maxReps: number } {
  if (planReps != null && planReps > 0) {
    return { minReps: planReps, maxReps: planReps + planRepHeadroom(planReps) };
  }

  const baseReps = defaultRepsFor(isCompound);
  return { minReps: baseReps - REP_RANGE_HALF_WIDTH, maxReps: baseReps + REP_RANGE_HALF_WIDTH };
}

function bodyweightRepTarget(
  last: LastWorkingSession,
  fromReps: number,
  ceiling: number
): StartTarget {
  if (fromReps >= ceiling) {
    return {
      weightKg: last.weightKg,
      reps: Math.max(fromReps, last.reps),
      kind: 'repeat',
      rule: { kind: 'ceiling', ceiling },
    };
  }

  return { weightKg: last.weightKg, reps: fromReps + 1, kind: 'progression' };
}

function computeUnratedTarget({
  last,
  planReps,
  isCompound,
  incrementKg,
  roundLoad,
  repCeiling,
}: StartTargetInput): StartTarget {
  const hold: StartTarget = { weightKg: last.weightKg, reps: last.reps, kind: 'repeat' };
  const worstReps = last.lowestReps ?? last.reps;
  if (planReps == null || planReps <= 0 || worstReps < planReps) {
    return hold;
  }

  const { minReps, maxReps } = repsFirstRange(isCompound, planReps);
  const range = { repMin: minReps, repMax: maxReps };
  if (repCeiling != null) {
    const target = bodyweightRepTarget(last, worstReps, repCeiling);
    return target.rule
      ? target
      : { ...target, rule: { kind: 'range', outcome: 'add_reps', ...range } };
  }

  if (worstReps < maxReps || !loadStepIsUsable(last.weightKg, incrementKg)) {
    return {
      weightKg: last.weightKg,
      reps: worstReps + 1,
      kind: 'progression',
      rule: { kind: 'range', outcome: 'add_reps', ...range },
    };
  }

  return {
    weightKg: roundLoad(last.weightKg + incrementKg),
    reps: minReps,
    kind: 'progression',
    rule: { kind: 'range', outcome: 'add_weight', ...range },
  };
}

export function computeStartTarget(input: StartTargetInput): StartTarget {
  const {
    last,
    failedBefore = false,
    missedPlanBefore = false,
    planReps,
    progressionMode,
    isCompound,
    incrementKg,
    roundLoad,
    repCeiling,
  } = input;
  const averageRir = last.averageRepsInReserve;
  if (last.complete === false) {
    return { weightKg: last.weightKg, reps: last.reps, kind: 'repeat' };
  }

  if (last.rirRecorded === false) {
    return computeUnratedTarget(input);
  }

  const worstReps = last.lowestReps ?? last.reps;
  const hitPlan = planReps == null || worstReps >= planReps;
  if (averageRir >= DEFAULT_TARGET_REPS_IN_RESERVE && hitPlan) {
    if (repCeiling != null) {
      return bodyweightRepTarget(last, worstReps, repCeiling);
    }

    const { minReps, maxReps } = repsFirstRange(isCompound, planReps);
    const canAddLoad = loadStepIsUsable(last.weightKg, incrementKg);
    if (progressionMode === 'weight_first' && canAddLoad) {
      return {
        weightKg: roundLoad(last.weightKg + incrementKg),
        reps: last.reps,
        kind: 'progression',
      };
    }

    if (worstReps < maxReps || !canAddLoad) {
      return { weightKg: last.weightKg, reps: worstReps + 1, kind: 'progression' };
    }

    return { weightKg: roundLoad(last.weightKg + incrementKg), reps: minReps, kind: 'progression' };
  }

  if (((last.failed ?? averageRir === 0) && failedBefore) || (!hitPlan && missedPlanBefore)) {
    const weightKg = deloadedLoad(last.weightKg, { incrementKg, roundLoad });
    return { weightKg, reps: last.reps, kind: weightKg < last.weightKg ? 'deload' : 'repeat' };
  }

  return { weightKg: last.weightKg, reps: last.reps, kind: 'repeat' };
}

export interface PlannedWorkingSet {
  id: string;
  weight: number;
  reps: number;
}

export interface StartSetChange {
  setId: string;
  weightKg: number;
  reps: number;
  adjustment: StartSetAdjustment;
}

export function planStartChanges(
  sets: readonly PlannedWorkingSet[],
  target: StartTarget,
  last: LastWorkingSession
): StartSetChange[] {
  const baseline = sets[0];
  if (!baseline) {
    return [];
  }

  const changes: StartSetChange[] = [];
  for (const set of sets) {
    const isStraight = sameLoad(set.weight, baseline.weight) && set.reps === baseline.reps;
    if (!isStraight) {
      continue;
    }

    const weightChanged = !sameLoad(set.weight, target.weightKg);
    const repsChanged = set.reps !== target.reps;
    if (!weightChanged && !repsChanged) {
      continue;
    }

    const field = weightChanged ? 'weight' : 'reps';
    changes.push({
      setId: set.id,
      weightKg: target.weightKg,
      reps: target.reps,
      adjustment: {
        cause: target.kind,
        field,
        from: field === 'weight' ? set.weight : set.reps,
        to: field === 'weight' ? target.weightKg : target.reps,
        plan: { weightKg: set.weight, reps: set.reps },
        last: {
          weightKg: last.weightKg,
          reps: last.reps,
          averageRepsInReserve: last.averageRepsInReserve,
        },
        now: { weightKg: target.weightKg, reps: target.reps },
        ...(target.rule ? { rule: target.rule } : {}),
      },
    });
  }

  return changes;
}
