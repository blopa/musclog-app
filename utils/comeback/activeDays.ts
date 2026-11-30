import { format } from 'date-fns';

const dayKey = (ms: number) => format(new Date(ms), 'yyyy-MM-dd');

export function countActiveDays(input: {
  workoutAt: readonly number[];
  foodDayAt: readonly number[];
  minimumDays: readonly string[];
  weekStart: number;
  weekEnd: number;
}): number {
  const days = new Set<string>();
  const inWeek = (ms: number) => ms >= input.weekStart && ms < input.weekEnd;
  for (const ms of [...input.workoutAt, ...input.foodDayAt]) {
    if (inWeek(ms)) {
      days.add(dayKey(ms));
    }
  }

  for (const key of input.minimumDays) {
    const ms = new Date(`${key}T00:00:00`).getTime();
    if (Number.isFinite(ms) && inWeek(ms)) {
      days.add(key);
    }
  }

  return days.size;
}
