import type { Units } from '@/constants/settings';
import type { EquipmentType } from '@/database/models/Exercise';
import { trainingRules } from '@/utils/rules/training';

import {
  defaultBarWeightKg,
  defaultGymSnapshot,
  type GymSnapshot,
  isBarLoadedEquipment,
} from './gym';
import { roundToLoadable } from './plateCalculator';
import {
  isPerformedWorkoutSet,
  isPlannedWorkoutSet,
  isWarmupSet,
  type WorkoutSetCompletionState,
  type WorkoutSetTypeState,
} from './workoutSetCompletion';

export interface WarmupSetPrescription {
  weightKg: number;
  reps: number;
}

export const WARMUP_RAMP: readonly { fraction: number; reps: number }[] = trainingRules.warmup.ramp;

export const EMPTY_BAR_REPS = trainingRules.warmup.emptyBarReps;
const EMPTY_BAR_MIN_RAMP_RATIO = trainingRules.warmup.emptyBarMinRampRatio;

const MAX_WARMUP_FRACTION_OF_WORKING = trainingRules.warmup.maxFractionOfWorking;
export const WARMUP_REST_SECONDS = trainingRules.warmup.restSeconds;

const SKIP_BELOW_BAR_RATIO = trainingRules.warmup.skipBelowBarRatio;

interface WarmupOptions {
  gym: GymSnapshot | null;
  equipmentType: EquipmentType | string | undefined;
  units: Units;
}

export function buildWarmupSets(
  workingKg: number,
  { gym, equipmentType, units }: WarmupOptions
): WarmupSetPrescription[] {
  if (!Number.isFinite(workingKg) || workingKg <= 0 || equipmentType === 'bodyweight') {
    return [];
  }

  const barLoaded = isBarLoadedEquipment(equipmentType);
  const barKg = barLoaded ? (gym?.barWeightKg ?? defaultBarWeightKg(units)) : 0;
  const loadingGym = gym ?? defaultGymSnapshot(units);
  const floorKg = barLoaded ? barKg : loadingGym.weightIncrementKg;

  if (barLoaded && workingKg <= barKg * SKIP_BELOW_BAR_RATIO) {
    return [];
  }

  const seen = new Set<number>();
  const sets: WarmupSetPrescription[] = [];
  for (const { fraction, reps } of WARMUP_RAMP) {
    const snapped = Math.max(
      floorKg,
      roundToLoadable(workingKg * fraction, equipmentType, loadingGym, units)
    );
    if (snapped >= workingKg * MAX_WARMUP_FRACTION_OF_WORKING || seen.has(snapped)) {
      continue;
    }

    seen.add(snapped);
    sets.push({ weightKg: snapped, reps });
  }

  if (barLoaded && sets.length > 0 && sets[0].weightKg >= barKg * EMPTY_BAR_MIN_RAMP_RATIO) {
    sets.unshift({ weightKg: barKg, reps: EMPTY_BAR_REPS });
  }

  return sets;
}

type SessionSet = WorkoutSetCompletionState & WorkoutSetTypeState;

export interface WarmupOffer {
  toAdd: WarmupSetPrescription[];
  canRemove: boolean;
}

export function warmupOfferFor({
  exerciseSets,
  currentSet,
  workingKg,
  ...options
}: WarmupOptions & {
  exerciseSets: readonly SessionSet[];
  currentSet: SessionSet;
  workingKg: number;
}): WarmupOffer {
  const offersRamp =
    !exerciseSets.some(isWarmupSet) &&
    !exerciseSets.some(isPerformedWorkoutSet) &&
    isPlannedWorkoutSet(currentSet);

  return {
    toAdd: offersRamp ? buildWarmupSets(workingKg, options) : [],
    canRemove: exerciseSets.some((set) => isWarmupSet(set) && isPlannedWorkoutSet(set)),
  };
}
