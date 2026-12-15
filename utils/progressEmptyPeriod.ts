export type EmptyProgressSection = 'bodyMetrics' | 'nutrition' | 'workouts';

type ProgressHistories = {
  weightHistory?: readonly unknown[];
  fatHistory?: readonly unknown[];
  nutritionHistory?: readonly unknown[];
  workoutVolumeHistory?: readonly unknown[];
  muscleGroupSets?: readonly unknown[];
};

const isEmpty = (series?: readonly unknown[]) => !series || series.length === 0;

export function emptyProgressSections(
  data: ProgressHistories | null | undefined
): EmptyProgressSection[] {
  const sections: EmptyProgressSection[] = [];

  if (isEmpty(data?.weightHistory) && isEmpty(data?.fatHistory)) {
    sections.push('bodyMetrics');
  }

  if (isEmpty(data?.nutritionHistory)) {
    sections.push('nutrition');
  }

  if (isEmpty(data?.workoutVolumeHistory) && isEmpty(data?.muscleGroupSets)) {
    sections.push('workouts');
  }

  return sections;
}
