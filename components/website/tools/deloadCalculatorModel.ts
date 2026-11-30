import type { Units } from '@/constants/settings';
import { defaultGymSnapshot, type GymSnapshot } from '@/utils/gym';
import { loadStepFor } from '@/utils/loadIncrement';
import { deloadedLoad, loadBelow } from '@/utils/setProgression';
import { displayToKg, kgToDisplay } from '@/utils/unitConversion';
import { LIGHTER_WEEK_TARGET_RIR, lighterSetCount } from '@/utils/weeklyTrainingRecommendation';

import { type PlateLine, solvePlateLoad } from './plateCalculatorModel';
import { isInRange, isWholeInRange, parseToolNumber } from './toolNumbers';
import {
  MAX_WORKING_WEIGHT,
  WARMUP_EQUIPMENT_TYPE,
  type WarmupEquipment,
} from './warmUpCalculatorModel';

export type DeloadEquipment = WarmupEquipment;
export const DELOAD_EQUIPMENT: readonly DeloadEquipment[] = ['barbell', 'dumbbell', 'machine'];

export const MAX_DELOAD_SETS = 20;

export const DELOAD_TABLE_CUTS: readonly number[] = [10, 15, 20];

export const DELOAD_TARGET_RIR = LIGHTER_WEEK_TARGET_RIR;

export const DELOAD_WEEKS = 1;

export interface DeloadInput {
  weight: number;
  sets: number;
}

export type DeloadProblem = 'weight' | 'sets';

export type DeloadValidation =
  { ok: true; input: DeloadInput } | { ok: false; problem: DeloadProblem | null };

export function validateDeloadInput(
  weightText: string,
  setsText: string,
  units: Units
): DeloadValidation {
  if (weightText.trim() === '' || setsText.trim() === '') {
    return { ok: false, problem: null };
  }

  const weight = parseToolNumber(weightText);
  const sets = parseToolNumber(setsText);
  if (!isInRange(weight, 0.01, MAX_WORKING_WEIGHT[units])) {
    return { ok: false, problem: 'weight' };
  }

  if (!isWholeInRange(sets, 1, MAX_DELOAD_SETS)) {
    return { ok: false, problem: 'sets' };
  }

  return { ok: true, input: { weight, sets } };
}

export interface DeloadLoad {
  cutPercent: number | null;
  weight: number;
  actualCutPercent: number;
  perSide: PlateLine[] | null;
}

export interface DeloadPlan {
  musclog: DeloadLoad;
  table: DeloadLoad[];
  lighter: boolean;
  setsKept: number;
  setsDropped: number;
  step: number;
}

const round1 = (value: number) => Math.round(value * 10) / 10;

export function planDeload(
  input: DeloadInput,
  options: { units: Units; equipment: DeloadEquipment; gym: GymSnapshot | null }
): DeloadPlan {
  const { units, equipment } = options;
  const barLoaded = equipment === 'barbell';
  const gym = barLoaded ? options.gym : null;
  const loadingGym = gym ?? defaultGymSnapshot(units);
  const step = loadStepFor(WARMUP_EQUIPMENT_TYPE[equipment], gym, units);
  const currentKg = displayToKg(input.weight, units);

  const loadFor = (cutPercent: number | null, snappedKg: number): DeloadLoad => {
    const targetKg = snappedKg > 0 && snappedKg < currentKg ? snappedKg : currentKg;
    const weight = round1(kgToDisplay(targetKg, units));
    return {
      cutPercent,
      weight,
      actualCutPercent: round1(((currentKg - targetKg) / currentKg) * 100),
      perSide: barLoaded ? solvePlateLoad(weight, units, loadingGym).perSide : null,
    };
  };

  const musclogKg = deloadedLoad(currentKg, step);
  const table = DELOAD_TABLE_CUTS.map((cut) =>
    loadFor(
      cut,
      loadBelow(currentKg, currentKg - Math.max(step.incrementKg, (currentKg * cut) / 100), step)
    )
  );
  const setsKept = lighterSetCount(input.sets);

  return {
    musclog: loadFor(null, musclogKg),
    table,
    lighter: musclogKg > 0 && musclogKg < currentKg,
    setsKept,
    setsDropped: input.sets - setsKept,
    step: round1(kgToDisplay(step.incrementKg, units)),
  };
}
