import type { MuscleGroup } from '@/database/models/Exercise';
import { muscleGroupFamily } from '@/database/models/muscleGroupFamily';
import { trainingRules } from '@/utils/rules/training';

export const RS_NOVICE = trainingRules.strength.tiers.novice;
export const RS_INTERMEDIATE = trainingRules.strength.tiers.intermediate;
export const RS_ADVANCED = trainingRules.strength.tiers.advanced;
export const RS_ELITE = trainingRules.strength.tiers.elite;

export const MAX_E1RM_REPS = trainingRules.strength.maxE1rmReps;

export type StrengthGender = 'male' | 'female' | 'other';

export const FEMALE_STRENGTH_FACTOR_LEGS = trainingRules.strength.femaleFactors.legs;
export const FEMALE_STRENGTH_FACTOR_UPPER = trainingRules.strength.femaleFactors.upper;
export const FEMALE_STRENGTH_FACTOR_DEFAULT = trainingRules.strength.femaleFactors.default;

export function strengthGenderFactor(
  gender: StrengthGender,
  muscleGroup?: MuscleGroup | null
): number {
  if (gender !== 'female') {
    return 1;
  }

  if (!muscleGroup) {
    return FEMALE_STRENGTH_FACTOR_DEFAULT;
  }

  // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
  switch (muscleGroupFamily(muscleGroup)) {
    case 'legs':
      return FEMALE_STRENGTH_FACTOR_LEGS;
    case 'torso':
    case 'arms':
      return FEMALE_STRENGTH_FACTOR_UPPER;
    default:
      return FEMALE_STRENGTH_FACTOR_DEFAULT;
  }
}

export function loadBenchmarkFor(loadMultiplier: number): number {
  return loadMultiplier > 0 ? loadMultiplier : 1;
}

export type StrengthSubject = {
  bodyWeightKg: number;
  loadMultiplier: number;
  gender: StrengthGender;
  muscleGroup?: MuscleGroup | null;
};

export function normalizedRelativeStrength(
  estimated1RmKg: number,
  { bodyWeightKg, loadMultiplier, gender, muscleGroup }: StrengthSubject
): number {
  return (
    estimated1RmKg /
    (bodyWeightKg * loadBenchmarkFor(loadMultiplier) * strengthGenderFactor(gender, muscleGroup))
  );
}
