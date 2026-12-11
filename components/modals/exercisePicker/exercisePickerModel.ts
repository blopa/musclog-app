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

const LEG_WORDS = ['leg', 'quad', 'hamstring', 'calf', 'glute'];
const ARM_WORDS = ['arm', 'bicep', 'tricep', 'shoulder', 'deltoid'];

export function normalizeMuscleGroup(
  muscleGroup: string
): Exclude<MuscleGroupFilter, 'all'> | null {
  const normalized = muscleGroup.toLowerCase();
  if (normalized.includes('chest')) {
    return 'chest';
  }

  if (normalized.includes('back') || normalized.includes('lat')) {
    return 'back';
  }

  if (LEG_WORDS.some((word) => normalized.includes(word))) {
    return 'legs';
  }

  if (ARM_WORDS.some((word) => normalized.includes(word))) {
    return 'arms';
  }

  return null;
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

export function emptyGroups<T>(): Record<MuscleGroupFilter, T[]> {
  return { all: [], chest: [], back: [], legs: [], arms: [] };
}
