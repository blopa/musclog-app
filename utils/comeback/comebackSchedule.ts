export function distributeWeekDays(workoutCount: number, weekDays: readonly number[]): number[][] {
  const days = Array.from(
    new Set(weekDays.filter((day) => Number.isInteger(day) && day >= 0 && day <= 6))
  ).sort((a, b) => a - b);
  const assigned: number[][] = Array.from({ length: Math.max(0, workoutCount) }, () => []);
  if (assigned.length === 0) {
    return assigned;
  }

  for (const [index, day] of days.entries()) {
    assigned[index % assigned.length].push(day);
  }

  return assigned;
}

export function defaultTrainingWeekDays(count: number): number[] {
  switch (Math.round(count)) {
    case 1:
      return [2];
    case 2:
      return [0, 3];
    case 3:
      return [0, 2, 4];
    default:
      return [0, 1, 3, 4];
  }
}
