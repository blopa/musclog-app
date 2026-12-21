import { loadNutritionDayStatuses } from '@/database/nutritionDayStatusRange';
import { ActivityHeatmapRepository } from '@/database/repositories/ActivityHeatmapRepository';
import { ExerciseGoalService } from '@/database/services/ExerciseGoalService';
import { freshStartLookback } from '@/utils/freshStart/habits';

export type FreshStartDays = { workoutDayIsos: string[]; foodDayIsos: string[] };

export async function loadFreshStartDays(seasonYear: number, today: Date): Promise<FreshStartDays> {
  const lookback = freshStartLookback(seasonYear);
  const start = lookback.start;
  const end = today.getTime() > lookback.end.getTime() ? today : lookback.end;

  const [workouts, statuses] = await Promise.all([
    ActivityHeatmapRepository.fetchDays('workouts', start, end),
    loadNutritionDayStatuses(start, end),
  ]);

  const workoutDayIsos = [...new Set(workouts.map((day) => day.date))].sort();
  const foodDayIsos = [
    ...new Set([...statuses.keys()].map((key) => new Date(key).toISOString().slice(0, 10))),
  ].sort();

  return { workoutDayIsos, foodDayIsos };
}

export async function loadCurrentWeeklyGoal(): Promise<number | null> {
  const goal = await ExerciseGoalService.getActiveConsistencyGoal();

  return goal?.targetSessionsPerWeek ?? null;
}
