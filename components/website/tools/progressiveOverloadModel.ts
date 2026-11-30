import type { ProgressionMode, Units } from '@/constants/settings';
import { defaultGymSnapshot, type GymSnapshot } from '@/utils/gym';
import { loadStepFor } from '@/utils/loadIncrement';
import { DEFAULT_TARGET_REPS_IN_RESERVE } from '@/utils/setAdjustment';
import { computeStartTarget, loadStepIsUsable } from '@/utils/setProgression';
import { displayToKg, kgToDisplay } from '@/utils/unitConversion';

import { type PlateLine, solvePlateLoad } from './plateCalculatorModel';
import { isInRange, isWholeInRange, parseToolNumber } from './toolNumbers';
import {
  MAX_WORKING_WEIGHT,
  WARMUP_EQUIPMENT_TYPE,
  type WarmupEquipment,
} from './warmUpCalculatorModel';

export type OverloadEquipment = WarmupEquipment;
export const OVERLOAD_EQUIPMENT: readonly OverloadEquipment[] = ['barbell', 'dumbbell', 'machine'];

export const OVERLOAD_PROGRESSION_MODES: readonly ProgressionMode[] = [
  'weight_first',
  'reps_first',
];

export const MAX_OVERLOAD_REPS = 50;
export const MAX_PLANNED_REPS = 30;
export const MAX_OVERLOAD_RESERVE = 9;
export const SUCCESS_REPS_IN_RESERVE = DEFAULT_TARGET_REPS_IN_RESERVE;

export interface OverloadInput {
  weight: number;
  reps: number;
  plannedReps: number;
  repsInReserve: number | null;
  complete: boolean;
  twoInARow: boolean;
}

export type OverloadProblem = 'weight' | 'reps' | 'plannedReps' | 'reserve';

export type OverloadValidation =
  { ok: true; input: OverloadInput } | { ok: false; problem: OverloadProblem | null };

export function validateOverloadInput(
  fields: {
    weight: string;
    reps: string;
    plannedReps: string;
    reserve: string;
    complete: boolean;
    twoInARow: boolean;
  },
  units: Units
): OverloadValidation {
  if (
    fields.weight.trim() === '' ||
    fields.reps.trim() === '' ||
    fields.plannedReps.trim() === ''
  ) {
    return { ok: false, problem: null };
  }

  const weight = parseToolNumber(fields.weight);
  const reps = parseToolNumber(fields.reps);
  const plannedReps = parseToolNumber(fields.plannedReps);
  const reserve = fields.reserve.trim() === '' ? null : parseToolNumber(fields.reserve);

  if (!isInRange(weight, 0.01, MAX_WORKING_WEIGHT[units])) {
    return { ok: false, problem: 'weight' };
  }

  if (!isWholeInRange(reps, 1, MAX_OVERLOAD_REPS)) {
    return { ok: false, problem: 'reps' };
  }

  if (!isWholeInRange(plannedReps, 1, MAX_PLANNED_REPS)) {
    return { ok: false, problem: 'plannedReps' };
  }

  if (fields.reserve.trim() !== '' && !isInRange(reserve, 0, MAX_OVERLOAD_RESERVE)) {
    return { ok: false, problem: 'reserve' };
  }

  return {
    ok: true,
    input: {
      weight,
      reps,
      plannedReps,
      repsInReserve: reserve,
      complete: fields.complete,
      twoInARow: fields.twoInARow,
    },
  };
}

export type OverloadKind = 'progression' | 'repeat' | 'deload';

export type OverloadReason =
  'addWeight' | 'addReps' | 'stepTooCoarse' | 'unfinished' | 'missedPlan' | 'tooHard' | 'deload';

export interface OverloadPlan {
  kind: OverloadKind;
  reason: OverloadReason;
  weight: number;
  weightKg: number;
  reps: number;
  change: number;
  changePercent: number;
  step: number;
  perSide: PlateLine[] | null;
}

const round1 = (value: number) => Math.round(value * 10) / 10;

export function planOverload(
  input: OverloadInput,
  options: {
    units: Units;
    equipment: OverloadEquipment;
    mode: ProgressionMode;
    gym: GymSnapshot | null;
  }
): OverloadPlan {
  const { units, equipment, mode } = options;
  const barLoaded = equipment === 'barbell';
  const gym = barLoaded ? options.gym : null;
  const equipmentType = WARMUP_EQUIPMENT_TYPE[equipment];
  const { incrementKg, roundLoad } = loadStepFor(equipmentType, gym, units);
  const lastKg = displayToKg(input.weight, units);
  const rated = input.repsInReserve !== null;

  const target = computeStartTarget({
    last: {
      weightKg: lastKg,
      reps: input.reps,
      lowestReps: input.reps,
      complete: input.complete,
      averageRepsInReserve: input.repsInReserve ?? 0,
      rirRecorded: rated,
    },
    failedBefore: input.twoInARow,
    missedPlanBefore: input.twoInARow,
    planReps: input.plannedReps,
    progressionMode: mode,
    isCompound: true,
    incrementKg,
    roundLoad,
  });

  const weight = round1(kgToDisplay(target.weightKg, units));
  const loadWentUp = target.weightKg > lastKg;
  let reason: OverloadReason;
  if (target.kind === 'deload') {
    reason = 'deload';
  } else if (target.kind === 'progression') {
    if (loadWentUp) {
      reason = 'addWeight';
    } else {
      reason =
        mode === 'weight_first' && !loadStepIsUsable(lastKg, incrementKg)
          ? 'stepTooCoarse'
          : 'addReps';
    }
  } else if (!input.complete) {
    reason = 'unfinished';
  } else if (input.reps < input.plannedReps) {
    reason = 'missedPlan';
  } else {
    reason = 'tooHard';
  }

  const loadingGym = gym ?? defaultGymSnapshot(units);
  const change = round1(weight - input.weight);

  return {
    kind: target.kind,
    reason,
    weight,
    weightKg: target.weightKg,
    reps: target.reps,
    change,
    changePercent: round1((change / input.weight) * 100),
    step: round1(kgToDisplay(incrementKg, units)),
    perSide: barLoaded ? solvePlateLoad(weight, units, loadingGym).perSide : null,
  };
}
