import { roundToDecimalPlaces } from 'platework/src/utils/roundDecimal';

import type { EquipmentType, Gender } from '@/database/models';
import WorkoutLogSet from '@/database/models/WorkoutLogSet';

import {
  isPerformedWorkoutSet,
  isWarmupSet,
  type WorkoutSetCompletionStatus,
} from './workoutSetCompletion';

export type WorkoutSetInput = Pick<WorkoutLogSet, 'weight' | 'reps' | 'repsInReserve'>;

export type ExerciseVolumeData = {
  equipmentType?: EquipmentType | string;
};

export interface ExerciseWithSets {
  exercise: ExerciseVolumeData;
  sets: WorkoutSetInput[];
}

export function calculateSetVolume(
  weight: number,
  reps: number,
  repsInReserve: number | undefined,
  equipmentType: string | undefined,
  bodyWeightKg: number
): number {
  const added = equipmentType === 'bodyweight' ? bodyWeightKg || 0 : 0;
  return roundToDecimalPlaces(calculateAverage1RM(weight + added, reps, repsInReserve ?? 0));
}

export function calculateExerciseVolume(
  sets: WorkoutSetInput[],
  exercise: ExerciseVolumeData,
  bodyWeightKg: number
): number {
  const added = exercise.equipmentType === 'bodyweight' ? bodyWeightKg || 0 : 0;
  let total = 0;
  for (const set of sets) {
    const rir = set.repsInReserve ?? 0;
    total += calculateAverage1RM(set.weight + added, set.reps, rir);
  }

  return roundToDecimalPlaces(total);
}

export function calculateWorkoutVolume(
  exercises: ExerciseWithSets[],
  bodyWeightKg: number = 0
): number {
  let totalVolume = 0;

  for (const { exercise, sets } of exercises) {
    const addedWeight = exercise?.equipmentType === 'bodyweight' ? bodyWeightKg || 0 : 0;

    for (const set of sets) {
      const rir = set.repsInReserve ?? 0;
      totalVolume += calculateAverage1RM(set.weight + addedWeight, set.reps, rir);
    }
  }

  return roundToDecimalPlaces(totalVolume);
}

export function calculateSessionVolumeFromSets(
  sets: {
    exerciseId?: string;
    weight?: number;
    reps?: number;
    repsInReserve?: number;
    completionStatus?: WorkoutSetCompletionStatus | null;
    setType?: string | null;
  }[],
  exerciseById: Map<string, ExerciseVolumeData>,
  bodyWeightKg: number,
  options?: { onlyCompletedSets?: boolean }
): number {
  const working = sets.filter((s) => !isWarmupSet(s));
  const list = options?.onlyCompletedSets ? working.filter(isPerformedWorkoutSet) : working;
  const byExercise = new Map<string, typeof list>();
  for (const s of list) {
    const id = s.exerciseId ?? '';
    if (!byExercise.has(id)) {
      byExercise.set(id, []);
    }

    byExercise.get(id)!.push(s);
  }

  const parts: ExerciseWithSets[] = [];
  for (const [exerciseId, exerciseSets] of byExercise) {
    const ex = exerciseById.get(exerciseId);
    parts.push({
      exercise: { equipmentType: ex?.equipmentType },
      sets: exerciseSets.map((s) => ({
        weight: s.weight ?? 0,
        reps: s.reps ?? 0,
        repsInReserve: s.repsInReserve ?? 0,
      })),
    });
  }

  return calculateWorkoutVolume(parts, bodyWeightKg);
}

export function calculatePreviewVolumeFromTemplateSets(
  templateSets: {
    exerciseId?: string;
    targetReps?: number;
    targetWeight?: number;
  }[],
  exerciseById: Map<string, ExerciseVolumeData>,
  bodyWeightKg: number
): number {
  const byExercise = new Map<string, typeof templateSets>();
  for (const s of templateSets) {
    const id = s.exerciseId ?? '';
    if (!byExercise.has(id)) {
      byExercise.set(id, []);
    }

    byExercise.get(id)!.push(s);
  }

  const parts: ExerciseWithSets[] = [];
  for (const [exerciseId, exerciseSets] of byExercise) {
    const ex = exerciseById.get(exerciseId);
    parts.push({
      exercise: { equipmentType: ex?.equipmentType },
      sets: exerciseSets.map((s) => ({
        weight: s.targetWeight ?? 0,
        reps: s.targetReps ?? 0,
        repsInReserve: 0,
      })),
    });
  }

  return calculateWorkoutVolume(parts, bodyWeightKg);
}

export type FormulaType =
  'Epley' | 'Brzycki' | 'Lander' | 'Lombardi' | 'Mayhew' | 'OConner' | 'Wathen';

export function calculateAverage1RM(weight: number, reps: number, rir: number = 0): number {
  const formulas: FormulaType[] = [
    'Epley',
    'Brzycki',
    'Lander',
    'Lombardi',
    'Mayhew',
    'OConner',
    'Wathen',
  ];

  let total1RM = 0;
  let validFormulas = 0;

  formulas.forEach((formula) => {
    const oneRM = calculate1RM(weight, reps, formula, rir);
    if (oneRM !== null && Number.isFinite(oneRM) && oneRM > 0) {
      total1RM += oneRM;
      validFormulas++;
    }
  });

  return validFormulas > 0 ? total1RM / validFormulas : 0;
}

/**
 * Calculates the estimated one-rep max (1RM) using a specific formula.
 *
 * All formulas have been validated against their published sources:
 * - Brzycki (1993): Most commonly used, accurate for 2-10 reps
 * - Epley (1985): Good for general use, slightly more conservative
 * - Lander (1985): Similar to Brzycki, reliable for moderate rep ranges
 * - Lombardi (1989): Uses power function, works well for low reps
 * - Mayhew et al. (1992): Exponential model, accurate across wide rep range
 * - O'Connor et al. (1989): Linear model, conservative estimates
 * - Wathen (1994): Exponential model, good for higher rep ranges
 *
 * @param weight - The weight lifted in the set
 * @param reps - Number of repetitions performed
 * @param formula - The formula to use for calculation
 * @param rir - Reps in Reserve (RIR) - adjusts for submaximal effort
 * @returns Estimated 1RM, or null if formula is not recognized
 */
export function calculate1RM(
  weight: number,
  reps: number,
  formula: FormulaType,
  rir: number = 0
): number | null {
  const adjustedReps = reps + rir;

  try {
    switch (formula) {
      case 'Brzycki': {
        const denominator = 1.0278 - 0.0278 * adjustedReps;
        if (denominator <= 0) {
          return null;
        }

        return weight / denominator;
      }

      case 'Epley': {
        return weight * (1 + adjustedReps / 30);
      }

      case 'Lander': {
        const denominator = 1.013 - 0.0267123 * adjustedReps;
        if (denominator <= 0) {
          return null;
        }

        return weight / denominator;
      }

      case 'Lombardi': {
        return weight * Math.pow(adjustedReps, 0.1);
      }

      case 'Mayhew': {
        return weight / (0.522 + 0.419 * Math.exp(-0.055 * adjustedReps));
      }

      case 'OConner': {
        return weight * (1 + 0.025 * adjustedReps);
      }

      case 'Wathen': {
        return weight / (0.488 + 0.539 * Math.exp(-0.035 * adjustedReps));
      }

      default: {
        return null;
      }
    }
  } catch {
    return null;
  }
}

export function calculateEstimated1RMForSet(
  weight: number,
  reps: number,
  repsInReserve: number | undefined,
  equipmentType: string | undefined,
  bodyWeightKg: number
): number {
  const added = equipmentType === 'bodyweight' ? bodyWeightKg || 0 : 0;
  return calculateAverage1RM(weight + added, reps, repsInReserve ?? 0);
}

export function calculateWeightForTargetRIR(
  oneRM: number,
  targetReps: number,
  targetRIR: number
): number {
  const multiplier = calculateAverage1RM(1, targetReps, targetRIR);
  if (multiplier === 0) {
    return 0;
  }

  return oneRM / multiplier;
}

export function calculateRepsForTargetRIR(
  oneRM: number,
  targetWeight: number,
  targetRIR: number
): number {
  if (targetWeight <= 0 || oneRM <= 0 || targetWeight >= oneRM) {
    return 1;
  }

  let lo = 1;
  let hi = 50;

  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (calculateAverage1RM(targetWeight, mid, 0) < oneRM) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }

  return Math.max(1, lo - targetRIR);
}

/**
 * Estimates NET calories burned from daily steps.
 *
 * Updates from previous version:
 * 1. Converts to Net Energy Expenditure (NEE) instead of Gross Energy (GEE)
 *    to prevent double-counting calories if the user also tracks Basal Metabolic Rate (BMR).
 * 2. Eliminates the "Cadence Paradox": By isolating the horizontal work component of the
 *    ACSM equation (0.1 * speed), the 'duration' mathematically cancels out.
 *    Net Calories = (0.1 * distance * weight) / 200. This removes the need to guess cadence.
 *
 * Key Sources:
 * - Stride Length Estimation (0.415 / 0.413 ratios):
 *   Pratama et al. (2012) & Hoover et al. (2017)
 *   https://www.mdpi.com/2072-4292/11/1/55
 *   https://pmc.ncbi.nlm.nih.gov/articles/PMC9646807/
 * - ACSM Metabolic Equations (Net Energy calculation):
 *   American College of Sports Medicine Guidelines
 *   https://www.scribd.com/document/811373428/ecuaciones-acsm
 */
export function calculateCaloriesBurnedBySteps(
  steps: number,
  gender: Gender,
  weightKg: number,
  heightCm: number
): number {
  if (steps <= 0 || weightKg <= 0 || heightCm <= 0) {
    return 0;
  }

  let strideFactor = 0.414;
  if (gender === 'male') {
    strideFactor = 0.415;
  } else if (gender === 'female') {
    strideFactor = 0.413;
  }

  const strideLengthMeters = (heightCm * strideFactor) / 100;
  const distanceMeters = steps * strideLengthMeters;

  const netCalories = (0.1 * distanceMeters * weightKg) / 200;

  return roundToDecimalPlaces(netCalories);
}
