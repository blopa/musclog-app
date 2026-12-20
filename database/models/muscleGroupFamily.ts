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

export type MuscleGroupSplit =
  | 'arms'
  | 'back'
  | 'cardio'
  | 'chest'
  | 'core'
  | 'full_body'
  | 'legs'
  | 'other'
  | 'posterior'
  | 'shoulders';

export const MUSCLE_GROUP_SPLIT: Record<MuscleGroup, MuscleGroupSplit> = {
  abdomen: 'core',
  abs: 'core',
  arms: 'arms',
  back: 'back',
  biceps: 'arms',
  calves: 'legs',
  cardio: 'cardio',
  chest: 'chest',
  core: 'core',
  forearms: 'arms',
  full_body: 'full_body',
  glutes: 'posterior',
  hamstrings: 'posterior',
  legs: 'legs',
  other: 'other',
  quads: 'legs',
  shoulders: 'shoulders',
  triceps: 'arms',
};

export function muscleGroupFamily(muscleGroup: MuscleGroup): MuscleGroupFamily {
  return MUSCLE_GROUP_FAMILY[muscleGroup] ?? 'other';
}

export const MUSCLE_GROUP_FILTER_IDS = [
  'chest',
  'back',
  'shoulders',
  'arms',
  'core',
  'legs',
  'glutes',
  'full_body',
  'cardio',
  'other',
] as const;

export type MuscleGroupFilterId = (typeof MUSCLE_GROUP_FILTER_IDS)[number];

export const MUSCLE_GROUP_FILTER: Record<MuscleGroup, MuscleGroupFilterId> = {
  abdomen: 'core',
  abs: 'core',
  arms: 'arms',
  back: 'back',
  biceps: 'arms',
  calves: 'legs',
  cardio: 'cardio',
  chest: 'chest',
  core: 'core',
  forearms: 'arms',
  full_body: 'full_body',
  glutes: 'glutes',
  hamstrings: 'legs',
  legs: 'legs',
  other: 'other',
  quads: 'legs',
  shoulders: 'shoulders',
  triceps: 'arms',
};

export function muscleGroupsOfFilters(filterIds: readonly string[]): string[] {
  return Object.entries(MUSCLE_GROUP_FILTER)
    .filter(([, filterId]) => filterIds.includes(filterId))
    .map(([muscleGroup]) => muscleGroup);
}
