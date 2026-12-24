export type ExerciseGroupRow<T> =
  | { kind: 'header'; key: string; group: string; count: number; isOpen: boolean }
  | { kind: 'exercise'; key: string; exercise: T; index: number; isLast: boolean };

export function buildExerciseGroupRows<T extends { id: string; muscleGroup: string }>(
  exercises: readonly T[],
  openGroups: Readonly<Record<string, boolean>>
): ExerciseGroupRow<T>[] {
  const grouped = new Map<string, T[]>();
  for (const exercise of exercises) {
    const group = grouped.get(exercise.muscleGroup);
    if (group) {
      group.push(exercise);
    } else {
      grouped.set(exercise.muscleGroup, [exercise]);
    }
  }

  return [...grouped.keys()].sort().flatMap((group): ExerciseGroupRow<T>[] => {
    const members = grouped.get(group) ?? [];
    const isOpen = openGroups[group] ?? false;
    const header: ExerciseGroupRow<T> = {
      kind: 'header',
      key: `group-${group}`,
      group,
      count: members.length,
      isOpen,
    };

    if (!isOpen) {
      return [header];
    }

    return [
      header,
      ...members.map((exercise, index): ExerciseGroupRow<T> => ({
        kind: 'exercise',
        key: exercise.id,
        exercise,
        index,
        isLast: index === members.length - 1,
      })),
    ];
  });
}
