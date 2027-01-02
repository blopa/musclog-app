import { SETTINGS } from '@/constants/settingDefinitions';
import type { Units } from '@/constants/settings';
import { NutritionService } from '@/database/services/NutritionService';
import { SettingsService } from '@/database/services/SettingsService';
import { WorkoutService } from '@/database/services/WorkoutService';
import {
  formatLocalCalendarDayIso,
  localCalendarDayPlusDays,
  localDayClosedRangeMaxMs,
  localDayStartMs,
  wallClockDateInTimezone,
} from '@/utils/calendarDate';
import type { CoachContextSource } from '@/utils/coachContext/contextSources';
import { foodDayKey, foodToday } from '@/utils/foodDay';
import { prompts, promptText } from '@/utils/promptText';
import { promptUnit } from '@/utils/promptUnit';
import { kgToDisplay } from '@/utils/unitConversion';
import { getWeightUnit } from '@/utils/units';
import { weekdayLabel } from '@/utils/weekdayLabel';
import { isWorkingSet } from '@/utils/workoutSetCompletion';

const NUTRITION_LOG_HISTORY_MAX_ENTRIES = 250;

const WORKOUT_HISTORY_MAX_WORKOUTS = 60;

type NutritionLogHistoryItem = {
  name: string;
  kcal: number;
  p: string;
  c: string;
  f: string;
  time: string;
};

type NutritionLogBucket = {
  dayKey: number;
  name: string;
  timestamp: number;
  timezone?: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
};

type WorkoutHistorySet = {
  weight: string;
  reps: number;
};

type WorkoutHistoryExercise = {
  name: string;
  sets: WorkoutHistorySet[];
};

type WorkoutHistoryItem = {
  name: string;
  duration: string;
  volume: string;
  exercises: WorkoutHistoryExercise[];
};

type WorkoutHistoryEntry = {
  dayKey: string;
  item: WorkoutHistoryItem;
};

function formatNutritionLogDayKey(dayKeyMs: number): string {
  const d = new Date(dayKeyMs);
  const yyyy = String(d.getUTCFullYear()).padStart(4, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${weekdayLabel(d.getUTCDay())}`;
}

function formatNutritionLogTime(ms: number, timezone?: string): string {
  const wallClock = wallClockDateInTimezone(ms, timezone);
  return `${String(wallClock.getHours()).padStart(2, '0')}:${String(
    wallClock.getMinutes()
  ).padStart(2, '0')}`;
}

function formatLocalDayLabel(ms: number): string {
  const d = new Date(ms);
  const yyyy = String(d.getFullYear()).padStart(4, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${weekdayLabel(d.getDay())}`;
}

function formatWorkoutWeight(kg: number, units: Units): string {
  const display = kgToDisplay(kg, units);
  const rounded = Math.round(display * 10) / 10;
  return `${rounded}${promptUnit(getWeightUnit(units))}`;
}

function renderWorkoutDayLines(entries: WorkoutHistoryEntry[]): string[] {
  const byDay = new Map<string, WorkoutHistoryItem[]>();
  for (const { dayKey, item } of entries) {
    const items = byDay.get(dayKey) ?? [];
    items.push(item);
    byDay.set(dayKey, items);
  }

  const lines: string[] = [];
  for (const [dayKey, items] of byDay) {
    lines.push(dayKey);
    for (const item of items) {
      lines.push(
        promptText(prompts.history.promptHistory.workoutLine, {
          name: item.name,
          duration: item.duration,
          volume: item.volume,
        })
      );
      for (const exercise of item.exercises) {
        const sets = exercise.sets.map((set) => `${set.weight} x${set.reps}`).join(', ');
        lines.push(`  ${exercise.name}: ${sets}`);
      }
    }
  }

  return lines;
}

async function mergeNutritionLogIntoBuckets(
  log: Awaited<ReturnType<typeof NutritionService.getNutritionLogsForDateRange>>[number],
  buckets: Map<string, NutritionLogBucket>
) {
  const dayKey = foodDayKey(log.date, log.timezone);
  const bucketKey = log.groupId ? `g:${dayKey}:${log.groupId}` : `l:${log.id}`;
  const existing = buckets.get(bucketKey);

  if (!existing && buckets.size >= NUTRITION_LOG_HISTORY_MAX_ENTRIES) {
    return;
  }

  const nutrients = await log.getNutrients();
  if (existing) {
    existing.calories += nutrients.calories;
    existing.protein += nutrients.protein;
    existing.carbs += nutrients.carbs;
    existing.fat += nutrients.fat;
    existing.timestamp = Math.min(existing.timestamp, log.date);
    return;
  }

  const name = log.groupId && log.loggedMealName ? log.loggedMealName : await log.getDisplayName();

  buckets.set(bucketKey, {
    dayKey,
    name,
    timestamp: log.date,
    timezone: log.timezone,
    calories: nutrients.calories,
    protein: nutrients.protein,
    carbs: nutrients.carbs,
    fat: nutrients.fat,
  });
}

function groupNutritionHistory(
  entries: NutritionLogBucket[]
): Record<string, NutritionLogHistoryItem[]> {
  const dayOrder = Array.from(new Set(entries.map((entry) => entry.dayKey))).sort((a, b) => a - b);

  const grouped: Record<string, NutritionLogHistoryItem[]> = {};
  for (const dayKey of dayOrder) {
    const dayEntries = entries
      .filter((entry) => entry.dayKey === dayKey)
      .sort((a, b) => a.timestamp - b.timestamp);

    grouped[formatNutritionLogDayKey(dayKey)] = dayEntries.map((entry) => ({
      name: entry.name,
      kcal: Math.round(entry.calories),
      p: `${Math.round(entry.protein)}${promptUnit('g')}`,
      c: `${Math.round(entry.carbs)}${promptUnit('g')}`,
      f: `${Math.round(entry.fat)}${promptUnit('g')}`,
      time: formatNutritionLogTime(entry.timestamp, entry.timezone),
    }));
  }

  return grouped;
}

async function buildWorkoutHistoryEntry(
  log: Awaited<ReturnType<typeof WorkoutService.getWorkoutHistory>>[number],
  units: Units
): Promise<WorkoutHistoryEntry | null> {
  try {
    const { workoutLog, sets, exercises } = await WorkoutService.getWorkoutWithDetails(log.id);
    const exerciseMap = new Map(exercises.map((ex) => [ex.id, ex]));

    const exercisesByName = new Map<string, WorkoutHistorySet[]>();
    for (const set of sets.filter(isWorkingSet)) {
      const exercise = exerciseMap.get(set.exerciseId ?? '');
      if (!exercise) {
        continue;
      }

      const name = exercise.name ?? prompts.history.promptHistory.unknownExercise;
      if (!exercisesByName.has(name)) {
        exercisesByName.set(name, []);
      }

      exercisesByName.get(name)!.push({
        weight: formatWorkoutWeight(set.weight ?? 0, units),
        reps: set.reps ?? 0,
      });
    }

    if (exercisesByName.size === 0) {
      return null;
    }

    const durationMin = workoutLog.completedAt
      ? Math.round((workoutLog.completedAt - workoutLog.startedAt) / 60000)
      : 0;

    return {
      dayKey: formatLocalDayLabel(workoutLog.startedAt),
      item: {
        name: workoutLog.workoutName,
        duration: `${durationMin}${promptUnit('min')}`,
        volume: formatWorkoutWeight(workoutLog.totalVolume ?? 0, units),
        exercises: Array.from(exercisesByName.entries()).map(([name, exSets]) => ({
          name,
          sets: exSets,
        })),
      },
    };
  } catch (error) {
    console.error('[coachPromptHistory] Error building workout history entry:', error);
    return null;
  }
}

export type PromptSection = { text: string; sources: CoachContextSource[] };

export const nutritionHistorySection = async (): Promise<PromptSection | null> => {
  try {
    const daysSetting = await SettingsService.get(SETTINGS.nutritionLogHistoryDays);
    if (daysSetting === 'none') {
      return null;
    }

    const days = parseInt(daysSetting, 10) || 0;
    if (days <= 0) {
      return null;
    }

    const endDate = foodToday();
    const startDate = localCalendarDayPlusDays(endDate, -(days - 1));
    const logs = await NutritionService.getNutritionLogsForDateRange(startDate, endDate);

    if (logs.length === 0) {
      return null;
    }

    const buckets = new Map<string, NutritionLogBucket>();
    const newestFirstLogs = [...logs].sort((a, b) => b.date - a.date);
    for (const log of newestFirstLogs) {
      await mergeNutritionLogIntoBuckets(log, buckets);
    }

    const entries = Array.from(buckets.values()).sort((a, b) => b.timestamp - a.timestamp);
    if (entries.length === 0) {
      return null;
    }

    const grouped = groupNutritionHistory(entries);

    return {
      text: [
        prompts.history.promptHistory.nutritionIntro,
        '```json',
        JSON.stringify(grouped),
        '```',
      ].join('\n'),
      sources: [
        {
          kind: 'foodDays',
          from: formatLocalCalendarDayIso(startDate),
          to: formatLocalCalendarDayIso(endDate),
          days: Object.keys(grouped).length,
        },
      ],
    };
  } catch (error) {
    console.error('[coachPromptHistory] Error fetching nutrition log history:', error);
    return null;
  }
};

export const getNutritionLogHistoryPrompt = async (): Promise<string> =>
  (await nutritionHistorySection())?.text ?? '';

export const workoutHistorySection = async (): Promise<PromptSection | null> => {
  try {
    const daysSetting = await SettingsService.get(SETTINGS.workoutHistoryDays);
    if (daysSetting === 'none') {
      return null;
    }

    const days = parseInt(daysSetting, 10) || 0;
    if (days <= 0) {
      return null;
    }

    const units = await SettingsService.get(SETTINGS.units);
    const now = new Date();
    const startDay = localCalendarDayPlusDays(now, -(days - 1));
    const startTs = localDayStartMs(startDay);
    const endTs = localDayClosedRangeMaxMs(now);

    const logs = await WorkoutService.getWorkoutHistory(
      { startDate: startTs, endDate: endTs },
      WORKOUT_HISTORY_MAX_WORKOUTS
    );
    if (logs.length === 0) {
      return null;
    }

    const entries = (
      await Promise.all([...logs].reverse().map((log) => buildWorkoutHistoryEntry(log, units)))
    ).filter((entry): entry is WorkoutHistoryEntry => entry != null);

    if (entries.length === 0) {
      return null;
    }

    return {
      text: [
        promptText(prompts.history.promptHistory.workoutIntro, { unit: getWeightUnit(units) }),
        ...renderWorkoutDayLines(entries),
      ].join('\n'),
      sources: [
        {
          kind: 'workoutDays',
          from: formatLocalCalendarDayIso(startDay),
          to: formatLocalCalendarDayIso(now),
        },
      ],
    };
  } catch (error) {
    console.error('[coachPromptHistory] Error fetching workout history:', error);
    return null;
  }
};

export const getWorkoutLogHistoryPrompt = async (): Promise<string> =>
  (await workoutHistorySection())?.text ?? '';

export const recentWorkoutsSection = async (
  count: number,
  excludeWorkoutLogIds: readonly string[] = []
): Promise<PromptSection | null> => {
  try {
    const units = await SettingsService.get(SETTINGS.units);
    const excluded = new Set(excludeWorkoutLogIds);
    const fetched = await WorkoutService.getWorkoutHistory(undefined, count + excluded.size);
    const logs = fetched.filter((log) => !excluded.has(log.id)).slice(0, count);
    if (logs.length === 0) {
      return null;
    }

    const entries = (
      await Promise.all([...logs].reverse().map((log) => buildWorkoutHistoryEntry(log, units)))
    ).filter((entry): entry is WorkoutHistoryEntry => entry != null);

    if (entries.length === 0) {
      return null;
    }

    return {
      text: [
        promptText(prompts.history.promptHistory.recentWorkoutsIntro, {
          unit: getWeightUnit(units),
        }),
        ...renderWorkoutDayLines(entries),
      ].join('\n'),
      sources: [{ kind: 'recentWorkouts', count: entries.length }],
    };
  } catch (error) {
    console.error('[coachPromptHistory] Error fetching recent workouts:', error);
    return null;
  }
};

export const getRecentWorkoutsPrompt = async (
  count: number,
  excludeWorkoutLogIds: readonly string[] = []
): Promise<string> => (await recentWorkoutsSection(count, excludeWorkoutLogIds))?.text ?? '';
