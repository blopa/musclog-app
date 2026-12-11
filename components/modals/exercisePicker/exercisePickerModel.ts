import type { MuscleGroup } from '@/database/models/Exercise';

export const MUSCLE_GROUP_FILTERS = ['all', 'chest', 'back', 'legs', 'arms'] as const;

export type MuscleGroupFilter = (typeof MUSCLE_GROUP_FILTERS)[number];

export const MUSCLE_TAB_KEYS = {
  all: 'workouts.addExercise.muscleGroups.all',
  chest: 'workouts.addExercise.muscleGroups.chest',
  back: 'workouts.addExercise.muscleGroups.back',
  legs: 'workouts.addExercise.muscleGroups.legs',
  arms: 'workouts.addExercise.muscleGroups.arms',
} as const satisfies Record<MuscleGroupFilter, string>;

export type PickerExerciseType = 'bodyweight' | 'compound' | 'machine' | 'isolation';

export const PICKER_MUSCLE_GROUPS: Record<
  Exclude<MuscleGroupFilter, 'all'>,
  readonly MuscleGroup[]
> = {
  chest: ['chest'],
  back: ['back'],
  legs: ['legs', 'quads', 'hamstrings', 'calves', 'glutes'],
  arms: ['arms', 'biceps', 'triceps', 'forearms', 'shoulders'],
};

export function exerciseTypeOf(mechanicType: string, equipmentType: string): PickerExerciseType {
  const mechanic = mechanicType.toLowerCase();
  const equipment = equipmentType.toLowerCase();

  if (equipment.includes('bodyweight') || equipment.includes('body weight')) {
    return 'bodyweight';
  }

  if (mechanic.includes('compound')) {
    return 'compound';
  }

  if (equipment.includes('machine')) {
    return 'machine';
  }

  return 'isolation';
}
