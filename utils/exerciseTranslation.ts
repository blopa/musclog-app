export function getMuscleGroupTranslationKey(muscleGroup?: string | null): string {
  const normalized = muscleGroup?.toLowerCase() || '';

  if (normalized.includes('chest')) {
    return 'workout.muscleGroups.chest';
  }

  if (
    normalized.includes('leg') ||
    normalized.includes('quad') ||
    normalized.includes('hamstring') ||
    normalized.includes('calf') ||
    normalized.includes('calves') ||
    normalized.includes('glute')
  ) {
    return 'workout.muscleGroups.legs';
  }

  if (
    normalized.includes('arm') ||
    normalized.includes('bicep') ||
    normalized.includes('tricep') ||
    normalized.includes('shoulder') ||
    normalized.includes('deltoid')
  ) {
    return 'workout.muscleGroups.arms';
  }

  if (normalized.includes('back') || normalized.includes('lat')) {
    return 'workout.muscleGroups.back';
  }

  return 'workout.muscleGroups.other';
}

export function getExerciseTypeTranslationKey(exerciseType?: string | null): string {
  return `workout.exerciseTypes.${exerciseType?.toLowerCase() || 'other'}`;
}

export function getMechanicTypeTranslationKey(mechanicType?: string | null): string {
  return `workout.exerciseTypes.${mechanicType?.toLowerCase() || 'other'}`;
}
