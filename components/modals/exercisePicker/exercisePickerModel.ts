import type { MuscleGroup } from '@/database/models/Exercise';

export const PICKER_TABS = ['all', 'frequent', 'chest', 'back', 'legs', 'arms'] as const;

export type PickerTab = (typeof PICKER_TABS)[number];

export type MuscleTab = Exclude<PickerTab, 'all' | 'frequent'>;

export const PICKER_TAB_KEYS = {
  all: 'workouts.addExercise.muscleGroups.all',
  frequent: 'workouts.addExercise.muscleGroups.frequent',
  chest: 'workouts.addExercise.muscleGroups.chest',
  back: 'workouts.addExercise.muscleGroups.back',
  legs: 'workouts.addExercise.muscleGroups.legs',
  arms: 'workouts.addExercise.muscleGroups.arms',
} as const satisfies Record<PickerTab, string>;

export type PickerExerciseType = 'bodyweight' | 'compound' | 'machine' | 'isolation';

export const PICKER_MUSCLE_GROUPS: Record<MuscleTab, readonly MuscleGroup[]> = {
  chest: ['chest'],
  back: ['back'],
  legs: ['legs', 'quads', 'hamstrings', 'calves', 'glutes'],
  arms: ['arms', 'biceps', 'triceps', 'forearms', 'shoulders'],
};

export function isMuscleTab(tab: PickerTab): tab is MuscleTab {
  return tab !== 'all' && tab !== 'frequent';
}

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
