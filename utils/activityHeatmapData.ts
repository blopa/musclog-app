import type { ActivityHeatmapSource } from '@/constants/settings';
import type { ActivityHeatmapDay } from '@/utils/activityHeatmap';
import { formatLocalCalendarDayIso, utcNormalizedDayKey } from '@/utils/calendarDate';

export const NUTRITION_HEATMAP_MAX_VALUE = 4;

export const WORKOUT_HEATMAP_MAX_VALUE = 1.5;

export function workoutHeatmapDays(startedAtMs: readonly number[]): ActivityHeatmapDay[] {
  const counts = new Map<string, number>();
  for (const startedAt of startedAtMs) {
    const iso = formatLocalCalendarDayIso(new Date(startedAt));
    counts.set(iso, (counts.get(iso) ?? 0) + 1);
  }

  return [...counts].map(([date, value]) => ({ date, value }));
}

type MealLogLike = {
  date: number;
  timezone?: string | null;
  type: string;
};

function mealDayIso(log: MealLogLike): string {
  return new Date(utcNormalizedDayKey(log.date, log.timezone)).toISOString().slice(0, 10);
}

export function nutritionHeatmapDays(logs: readonly MealLogLike[]): ActivityHeatmapDay[] {
  const mealsByDay = new Map<string, Set<string>>();
  for (const log of logs) {
    const iso = mealDayIso(log);
    const meals = mealsByDay.get(iso) ?? new Set<string>();
    meals.add(log.type);
    mealsByDay.set(iso, meals);
  }

  return [...mealsByDay].map(([date, meals]) => ({ date, value: meals.size }));
}

export function nutritionMealEntries(
  logs: readonly MealLogLike[]
): { day: string; type: string }[] {
  const seen = new Set<string>();
  const entries: { day: string; type: string }[] = [];
  for (const log of logs) {
    const day = mealDayIso(log);
    const key = `${day}|${log.type}`;
    if (!seen.has(key)) {
      seen.add(key);
      entries.push({ day, type: log.type });
    }
  }

  return entries;
}

export const ACTIVITY_SOURCES = {
  workouts: {
    maxValue: WORKOUT_HEATMAP_MAX_VALUE,
    titleKey: 'home.heatmaps.workouts.title',
    noneKey: 'home.heatmaps.workouts.none',
    countKey: 'home.heatmaps.workouts.count',
  },
  nutrition: {
    maxValue: NUTRITION_HEATMAP_MAX_VALUE,
    titleKey: 'home.heatmaps.nutrition.title',
    noneKey: 'home.heatmaps.nutrition.none',
    countKey: 'home.heatmaps.nutrition.count',
  },
} as const satisfies Record<
  ActivityHeatmapSource,
  { maxValue: number; titleKey: string; noneKey: string; countKey: string }
>;

export function describeActivityValue(
  t: (key: string, options?: { count: number }) => string,
  source: ActivityHeatmapSource,
  value: number
): string {
  const { noneKey, countKey } = ACTIVITY_SOURCES[source];

  return value === 0 ? t(noneKey) : t(countKey, { count: value });
}
