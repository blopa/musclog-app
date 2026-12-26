import { withFastedZeroDays } from '@/database/nutritionDayCoverage';
import { SettingsService } from '@/database/services/SettingsService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { WorkoutService } from '@/database/services/WorkoutService';
import {
  type FoodEntry,
  groupByDay,
  isoFromDayKey,
  readFoodEntries,
  sumNutrients,
  withNutrients,
} from '@/services/foodWindow';
import { buildWorkoutSummaryJson } from '@/services/workoutSummaryJson';
import {
  dayKeyRange,
  formatLocalCalendarDayIso,
  localDayClosedRangeMaxMs,
  localDayStartFromUtcMs,
  localDayStartMs,
  parseLocalCalendarDate,
  utcDayKeyFromLocalDate,
} from '@/utils/calendarDate';
import { roundToDecimalPlaces } from '@/utils/roundDecimal';
import { kgToDisplay, storedWeightToKg } from '@/utils/unitConversion';

export type PeriodDay = {
  date: number;
  fasted?: true;
  meals?: { mealType: string; food: string }[];
  calories?: number;
  protein?: number;
  netCarbs?: number;
  fat?: number;
  fiber?: number;
};

async function loggedMealDays(entries: FoodEntry[]): Promise<PeriodDay[]> {
  const named = await Promise.all(
    entries.map(async (entry) => {
      try {
        return { ...entry, food: await entry.log.getDisplayName() };
      } catch (error) {
        console.error('Error getting food name for log:', error);

        return null;
      }
    })
  );

  return groupByDay(named.filter((entry) => entry !== null)).map(({ date, entries }) => ({
    date,
    meals: entries.map(({ log, food }) => ({ mealType: log.type, food })),
  }));
}

async function loggedTotalDays(entries: FoodEntry[]): Promise<PeriodDay[]> {
  const counted = await Promise.all(
    entries.map(async (entry) => {
      try {
        return await withNutrients(entry);
      } catch (error) {
        console.error('Error getting nutrients for log:', error);

        return null;
      }
    })
  );

  return groupByDay(counted.filter((entry) => entry !== null)).map(({ date, entries }) => {
    const { calories, protein, carbs, fat, fiber } = sumNutrients(entries);

    return { date, calories, protein, netCarbs: carbs, fat, fiber };
  });
}

export async function getNutritionPeriodData(
  startDateObj: Date,
  endDateObj: Date,
  intuitiveEatingMode: boolean
): Promise<{ nutritionData: string; metricsData: string }> {
  let nutritionData = '[]';
  try {
    const entries = await readFoodEntries(startDateObj, endDateObj);
    const logged = intuitiveEatingMode
      ? await loggedMealDays(entries)
      : await loggedTotalDays(entries);
    const range = dayKeyRange(
      utcDayKeyFromLocalDate(startDateObj),
      utcDayKeyFromLocalDate(endDateObj)
    );
    const { days } = await withFastedZeroDays<PeriodDay>(logged, range, (date) => ({
      date,
      fasted: true,
    }));

    nutritionData = JSON.stringify(
      days.map(({ date, ...day }) => ({ date: isoFromDayKey(date), ...day })),
      null,
      2
    );
  } catch (error) {
    console.error('Error fetching nutrition logs for insights prompt:', error);
  }

  let metricsData = '[]';
  try {
    const units = await SettingsService.getUnits();
    const weightKey = units === 'imperial' ? 'weightLbs' : 'weightKg';
    const startTs = localDayStartMs(startDateObj);
    const endTs = localDayClosedRangeMaxMs(endDateObj);
    const [weightMetrics, bodyFatMetrics] = await Promise.all([
      UserMetricService.getMetricsHistory('weight', { startDate: startTs, endDate: endTs }),
      UserMetricService.getMetricsHistory('body_fat', { startDate: startTs, endDate: endTs }),
    ]);
    const byDate = new Map<
      string,
      { weightKg?: number; weightLbs?: number; fatPercentage?: number }
    >();
    for (const m of weightMetrics) {
      const { value, unit: storedUnit } = await m.getDecrypted();
      const dateKey = formatLocalCalendarDayIso(new Date(localDayStartFromUtcMs(m.date)));
      const existing = byDate.get(dateKey) ?? {};
      const weight = kgToDisplay(storedWeightToKg(value, storedUnit), units);
      byDate.set(dateKey, { ...existing, [weightKey]: roundToDecimalPlaces(weight, 1) });
    }

    for (const m of bodyFatMetrics) {
      const { value } = await m.getDecrypted();
      const dateKey = formatLocalCalendarDayIso(new Date(localDayStartFromUtcMs(m.date)));
      const existing = byDate.get(dateKey) ?? {};
      byDate.set(dateKey, { ...existing, fatPercentage: value });
    }

    const metricsArray = Array.from(byDate.entries())
      .map(([date, v]) => ({ date, ...v }))
      .sort((a, b) => a.date.localeCompare(b.date));
    metricsData = JSON.stringify(metricsArray, null, 2);
  } catch (error) {
    console.error('Error fetching user metrics for nutrition prompt:', error);
  }

  return { nutritionData, metricsData };
}

export async function getWorkoutsPeriodJson(
  startDate: string,
  endDate: string,
  language: string,
  maxWorkouts?: number
): Promise<{ workoutsJson: string; cappedAt: string | null }> {
  let workoutsJson = '[]';
  let cappedAt: string | null = null;
  try {
    const units = await SettingsService.getUnits();
    const startTs = localDayStartMs(parseLocalCalendarDate(startDate));
    const endTs = localDayClosedRangeMaxMs(parseLocalCalendarDate(endDate));
    const logs = await WorkoutService.getWorkoutHistory({ startDate: startTs, endDate: endTs });
    const shown = logs.slice(0, maxWorkouts);
    const oldest = shown.at(-1);
    if (oldest && shown.length < logs.length) {
      cappedAt = formatLocalCalendarDayIso(new Date(oldest.startedAt));
    }

    const summaries: string[] = [];
    for (const log of shown) {
      const json = await buildWorkoutSummaryJson(log.id, units, language);
      if (json !== '{}') {
        summaries.push(json);
      }
    }

    workoutsJson = summaries.length > 0 ? '[' + summaries.join(',\n') + ']' : '[]';
  } catch (error) {
    console.error('Error fetching recent workouts for insights prompt:', error);
  }

  return { workoutsJson, cappedAt };
}
