import type { MuscleGroup } from './Exercise';

export type MuscleGroupFamily = 'arms' | 'core' | 'legs' | 'other' | 'torso';

export const MUSCLE_GROUP_FAMILY: Record<MuscleGroup, MuscleGroupFamily> = {
  abdomen: 'core',
  abs: 'core',
  arms: 'arms',
  back: 'torso',
  biceps: 'arms',
  calves: 'legs',
  cardio: 'other',
  chest: 'torso',
  core: 'core',
  forearms: 'arms',
  full_body: 'other',
  glutes: 'legs',
  hamstrings: 'legs',
  legs: 'legs',
  other: 'other',
  quads: 'legs',
  shoulders: 'torso',
  triceps: 'arms',
};

export function muscleGroupFamily(muscleGroup: MuscleGroup): MuscleGroupFamily {
  return MUSCLE_GROUP_FAMILY[muscleGroup] ?? 'other';
}
