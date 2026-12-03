import type { MuscleGroup } from '@/database/models/Exercise';
import { muscleGroupFamily } from '@/database/models/muscleGroupFamily';

export const RS_NOVICE = 0.6;
export const RS_INTERMEDIATE = 1.0;
export const RS_ADVANCED = 1.5;
export const RS_ELITE = 1.8;

export const MAX_E1RM_REPS = 10;

export type StrengthGender = 'male' | 'female' | 'other';

export const FEMALE_STRENGTH_FACTOR_LEGS = 0.75;
export const FEMALE_STRENGTH_FACTOR_UPPER = 0.6;
export const FEMALE_STRENGTH_FACTOR_DEFAULT = 0.7;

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
