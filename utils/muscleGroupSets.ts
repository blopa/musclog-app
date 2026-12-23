import type { MuscleGroup } from '@/database/models/Exercise';
import { MUSCLE_GROUP_FILTER, type MuscleGroupFilterId } from '@/database/models/muscleGroupFamily';

export const MUSCLE_FILTER_LABEL_KEYS = {
  chest: 'workout.muscleGroups.chest',
  back: 'workout.muscleGroups.back',
  shoulders: 'workout.muscleGroups.shoulders',
  arms: 'workout.muscleGroups.arms',
  core: 'workout.muscleGroups.core',
  legs: 'workout.muscleGroups.legs',
  glutes: 'workout.muscleGroups.glutes',
  full_body: 'workout.muscleGroups.full_body',
  cardio: 'workout.muscleGroups.cardio',
  other: 'workout.muscleGroups.other',
} as const satisfies Record<MuscleGroupFilterId, string>;

export function setsByMuscleFilter(
  sets: readonly { muscleGroup: string; sets: number }[]
): { muscleGroup: MuscleGroupFilterId; sets: number }[] {
  const totals = new Map<MuscleGroupFilterId, number>();
  for (const entry of sets) {
    const group = MUSCLE_GROUP_FILTER[entry.muscleGroup.toLowerCase() as MuscleGroup] ?? 'other';
    totals.set(group, (totals.get(group) ?? 0) + entry.sets);
  }

  return Array.from(totals, ([muscleGroup, total]) => ({ muscleGroup, sets: total })).sort(
    (a, b) => b.sets - a.sets
  );
}
