import { roundToDecimalPlaces } from 'platework/src/utils/roundDecimal';

import { SETTINGS } from '@/constants/settingDefinitions';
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
import { buildWorkoutSummariesJson } from '@/services/workoutSummaryJson';
import { attempt } from '@/utils/attempt';
import {
  formatLocalCalendarDayIso,
  localDayClosedRangeMaxMs,
  localDayStartFromUtcMs,
  localDayStartMs,
  parseLocalCalendarDate,
  utcDayKeyFromLocalDate,
} from '@/utils/calendarDate';
import { foodDayKeyRange } from '@/utils/foodDay';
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
    entries.map((entry) =>
      attempt(
        'periodPromptData.foodName',
        async () => ({ ...entry, food: await entry.log.getDisplayName() }),
        null
      )
    )
  );

  return groupByDay(named.filter((entry) => entry !== null)).map(({ date, entries }) => ({
    date,
    meals: entries.map(({ log, food }) => ({ mealType: log.type, food })),
  }));
}

async function loggedTotalDays(entries: FoodEntry[]): Promise<PeriodDay[]> {
  const counted = await Promise.all(
    entries.map((entry) => attempt('periodPromptData.nutrients', () => withNutrients(entry), null))
  );

  return groupByDay(counted.filter((entry) => entry !== null)).map(({ date, entries }) => {
    const { calories, protein, carbs, fat, fiber } = sumNutrients(entries);

    return { date, calories, protein, netCarbs: carbs, fat, fiber };
  });
}

async function readNutritionDays(
  startDateObj: Date,
  endDateObj: Date,
  intuitiveEatingMode: boolean
): Promise<string> {
  const entries = await readFoodEntries(startDateObj, endDateObj);
  const logged = intuitiveEatingMode
    ? await loggedMealDays(entries)
    : await loggedTotalDays(entries);
  const range = foodDayKeyRange(
    utcDayKeyFromLocalDate(startDateObj),
    utcDayKeyFromLocalDate(endDateObj)
  );
  const { days } = await withFastedZeroDays<PeriodDay>(logged, range, (date) => ({
    date,
    fasted: true,
  }));

  return JSON.stringify(
    days.map(({ date, ...day }) => ({ date: isoFromDayKey(date), ...day })),
    null,
    2
  );
}

async function readBodyMetrics(startDateObj: Date, endDateObj: Date): Promise<string> {
  const units = await SettingsService.get(SETTINGS.units);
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

  return JSON.stringify(metricsArray, null, 2);
}

export type NutritionPeriodData = { metricsJson: string; daysJson: string };

export async function getNutritionPeriodData(
  startDate: string,
  endDate: string,
  intuitiveEatingMode: boolean
): Promise<NutritionPeriodData> {
  const start = parseLocalCalendarDate(startDate);
  const end = parseLocalCalendarDate(endDate);
  const [daysJson, metricsJson] = await Promise.all([
    readNutritionDays(start, end, intuitiveEatingMode),
    readBodyMetrics(start, end),
  ]);

  return { metricsJson, daysJson };
}

export async function getWorkoutsPeriodJson(
  startDate: string,
  endDate: string,
  language: string,
  maxWorkouts?: number
): Promise<{ workoutsJson: string; cappedAt: string | null }> {
  const units = await SettingsService.get(SETTINGS.units);
  const startTs = localDayStartMs(parseLocalCalendarDate(startDate));
  const endTs = localDayClosedRangeMaxMs(parseLocalCalendarDate(endDate));
  const logs = await WorkoutService.getWorkoutHistory(
    { startDate: startTs, endDate: endTs },
    maxWorkouts === undefined ? undefined : maxWorkouts + 1
  );
  const shown = logs.slice(0, maxWorkouts);
  const oldest = shown.at(-1);
  const cappedAt =
    oldest && shown.length < logs.length
      ? formatLocalCalendarDayIso(new Date(oldest.startedAt))
      : null;

  return { workoutsJson: await buildWorkoutSummariesJson(shown, units, language), cappedAt };
}
