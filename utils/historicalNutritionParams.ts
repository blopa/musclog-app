import { NutritionService } from '@/database/services/NutritionService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { getDayStartMinutes } from '@/utils/dayStart';
import { foodDayDate, foodDayKey } from '@/utils/foodDay';
import { nutritionRules } from '@/utils/rules/nutrition';

import {
  bucketPointsByUtcWeek,
  calendarDateFromRecordDay,
  localDayClosedRangeMaxMs,
  localDayKeyPlusCalendarDays,
  localDayStartMs,
  MS_PER_SOLAR_DAY,
  utcDayKeyFromLocalDate,
  utcNormalizedDayKey,
} from './calendarDate';
import {
  calculateTrendWeightSeries,
  TREND_WEIGHT_WARMUP_DAYS,
  trendWeightAtOrBefore,
} from './trendWeight';
import { storedWeightToKg } from './unitConversion';

export const HISTORICAL_NUTRITION_LOOKBACK_DAYS = nutritionRules.historicalNutrition.lookbackDays;
export const MIN_DAYS_WITH_NUTRITION = nutritionRules.historicalNutrition.minDaysWithNutrition;
export const MIN_WEIGHT_ENTRIES = nutritionRules.historicalNutrition.minWeightEntries;

function average(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }

  return values.reduce((a, b) => a + b, 0) / values.length;
}

export interface HistoricalNutritionParams {
  historicalTotalCalories: number;
  historicalTotalDays: number;
  historicalWeightChangeDays: number;
  historicalInitialWeightKg: number;
  historicalFinalWeightKg: number;
  historicalInitialFatPercent?: number;
  historicalFinalFatPercent?: number;
}

type HistoricalNutritionOptions = {
  asOfDate?: Date;
  useWeeklyFatAverages?: boolean;
  lookbackDays?: number;
  minNutritionDays?: number;
  excludeUnloggedDays?: boolean;
};

export async function getHistoricalNutritionParams(
  options: HistoricalNutritionOptions
): Promise<HistoricalNutritionParams | null> {
  return (await readHistoricalWindow(options))?.params ?? null;
}

export interface HistoricalNutritionWindow {
  params: HistoricalNutritionParams;
  startMs: number;
  endMs: number;
  fromPastWindow: boolean;
}

const inFlightWindows = new Map<string, Promise<HistoricalNutritionWindow | null>>();

export function getLatestHistoricalNutritionWindow(
  options: Omit<HistoricalNutritionOptions, 'excludeUnloggedDays'>
): Promise<HistoricalNutritionWindow | null> {
  const asOfDate = options.asOfDate ?? new Date();
  const {
    useWeeklyFatAverages = true,
    lookbackDays = HISTORICAL_NUTRITION_LOOKBACK_DAYS,
    minNutritionDays = MIN_DAYS_WITH_NUTRITION,
  } = options;
  const key = [
    localDayStartMs(asOfDate),
    lookbackDays,
    minNutritionDays,
    useWeeklyFatAverages,
  ].join(':');

  const existing = inFlightWindows.get(key);
  if (existing) {
    return existing;
  }

  const request = readLatestHistoricalNutritionWindow({ ...options, asOfDate }).finally(() => {
    if (inFlightWindows.get(key) === request) {
      inFlightWindows.delete(key);
    }
  });
  inFlightWindows.set(key, request);
  return request;
}

async function readLatestHistoricalNutritionWindow(
  options: Omit<HistoricalNutritionOptions, 'excludeUnloggedDays'> & { asOfDate: Date }
): Promise<HistoricalNutritionWindow | null> {
  const { asOfDate } = options;
  const recent = await readHistoricalWindow({ ...options, asOfDate, excludeUnloggedDays: true });
  if (recent) {
    return { ...recent, fromPastWindow: false };
  }

  for (const anchor of await pastWindowAnchors(asOfDate)) {
    const past = await readHistoricalWindow({
      ...options,
      asOfDate: new Date(anchor),
      excludeUnloggedDays: true,
    });
    if (past) {
      return { ...past, fromPastWindow: true };
    }
  }

  return null;
}

async function pastWindowAnchors(asOfDate: Date): Promise<number[]> {
  const asOfDayMs = localDayStartMs(asOfDate);
  const maxMs = localDayClosedRangeMaxMs(asOfDate);
  const [lastFood, lastWeight] = await Promise.all([
    NutritionService.getLatestLogOnOrBefore(maxMs + getDayStartMinutes() * 60_000),
    UserMetricService.getLatestOnOrBefore('weight', maxMs),
  ]);

  const anchors: number[] = [];
  const lastFoodDayMs = lastFood ? foodDayDate(lastFood.date, lastFood.timezone).getTime() : null;
  if (lastFoodDayMs !== null) {
    anchors.push(localDayKeyPlusCalendarDays(lastFoodDayMs, 1));
  }

  if (lastWeight) {
    const lastWeightDayMs = calendarDateFromRecordDay(
      lastWeight.date,
      lastWeight.timezone
    ).getTime();
    if (lastFoodDayMs === null || lastWeightDayMs < lastFoodDayMs) {
      anchors.push(lastWeightDayMs);
    }
  }

  return anchors.filter((anchor) => anchor < asOfDayMs);
}

async function readHistoricalWindow(
  options: HistoricalNutritionOptions
): Promise<Omit<HistoricalNutritionWindow, 'fromPastWindow'> | null> {
  const {
    asOfDate = new Date(),
    useWeeklyFatAverages = true,
    lookbackDays = HISTORICAL_NUTRITION_LOOKBACK_DAYS,
    minNutritionDays = MIN_DAYS_WITH_NUTRITION,
  } = options;

  const endDayStartTs = localDayStartMs(asOfDate);
  const endMetricTs = localDayClosedRangeMaxMs(asOfDate);
  const startTs = localDayKeyPlusCalendarDays(endDayStartTs, -lookbackDays);

  const utcStartKey = utcDayKeyFromLocalDate(new Date(startTs));

  const dateRange = { startDate: startTs, endDate: endMetricTs };
  const weightDateRange = {
    startDate: localDayKeyPlusCalendarDays(startTs, -TREND_WEIGHT_WARMUP_DAYS),
    endDate: endMetricTs,
  };

  const [weightMetrics, bodyFatMetrics] = await Promise.all([
    UserMetricService.getMetricsHistory('weight', weightDateRange),
    UserMetricService.getMetricsHistory('body_fat', dateRange),
  ]);

  const weightWithDecrypted = await Promise.all(
    weightMetrics.map(async (m) => {
      const d = await m.getDecrypted();
      const valueKg = storedWeightToKg(d.value, d.unit);
      return {
        date: utcNormalizedDayKey(m.date, m.timezone),
        value: valueKg,
      };
    })
  );

  if (weightWithDecrypted.length < MIN_WEIGHT_ENTRIES) {
    return null;
  }

  const trend = calculateTrendWeightSeries(weightWithDecrypted);
  const firstTrendInWindow = trend.find((point) => point.date >= utcStartKey);
  const finalTrend = trendWeightAtOrBefore(trend, utcDayKeyFromLocalDate(asOfDate));
  if (!firstTrendInWindow || !finalTrend || firstTrendInWindow.date >= finalTrend.date) {
    return null;
  }

  const initialWeight = firstTrendInWindow.value;
  const finalWeight = finalTrend.value;

  const historicalWeightChangeDays = (finalTrend.date - firstTrendInWindow.date) / MS_PER_SOLAR_DAY;
  const firstDay = calendarDateFromRecordDay(firstTrendInWindow.date, '+00:00');
  const lastDay = calendarDateFromRecordDay(finalTrend.date, '+00:00');
  const lastIntakeDay = new Date(localDayKeyPlusCalendarDays(lastDay.getTime(), -1));
  const [rangeNutrients, nutritionLogs] = await Promise.all([
    NutritionService.getRangeNutrients(firstDay, lastIntakeDay),
    NutritionService.getNutritionLogsForDateRange(firstDay, lastIntakeDay),
  ]);
  const loggedDayKeys = new Set(
    nutritionLogs
      .map((log) => foodDayKey(log.date, log.timezone))
      .filter((day) => day >= firstTrendInWindow.date && day < finalTrend.date)
  );
  if (loggedDayKeys.size < minNutritionDays || rangeNutrients.calories <= 0) {
    return null;
  }

  const historicalTotalDays =
    rangeNutrients.effectiveDayCount ??
    (options.excludeUnloggedDays ? loggedDayKeys.size : historicalWeightChangeDays);

  let initialFatPercent: number | undefined;
  let finalFatPercent: number | undefined;

  if (bodyFatMetrics.length > 0) {
    const bodyFatWithDecrypted = await Promise.all(
      bodyFatMetrics.map(async (m) => {
        const d = await m.getDecrypted();
        return { date: m.date, timezone: m.timezone, value: d.value };
      })
    );

    const anchoredBodyFat = bodyFatWithDecrypted.filter((metric) => {
      const day = utcNormalizedDayKey(metric.date, metric.timezone);
      return day >= firstTrendInWindow.date && day <= finalTrend.date;
    });
    anchoredBodyFat.sort(
      (a, b) => utcNormalizedDayKey(a.date, a.timezone) - utcNormalizedDayKey(b.date, b.timezone)
    );
    if (anchoredBodyFat.length && useWeeklyFatAverages) {
      const bodyFatByWeek = bucketPointsByUtcWeek(anchoredBodyFat, firstTrendInWindow.date);
      const weekIndices = Array.from(bodyFatByWeek.keys()).sort((a, b) => a - b);
      if (weekIndices.length >= 2) {
        initialFatPercent = average(bodyFatByWeek.get(weekIndices[0])!.map((x) => x.value));
        finalFatPercent = average(
          bodyFatByWeek.get(weekIndices[weekIndices.length - 1])!.map((x) => x.value)
        );
      } else {
        initialFatPercent = anchoredBodyFat[0].value;
        finalFatPercent = anchoredBodyFat[anchoredBodyFat.length - 1].value;
      }
    } else if (anchoredBodyFat.length) {
      initialFatPercent = anchoredBodyFat[0].value;
      finalFatPercent = anchoredBodyFat[anchoredBodyFat.length - 1].value;
    }
  }

  return {
    params: {
      historicalTotalCalories: Math.round(rangeNutrients.calories),
      historicalTotalDays,
      historicalWeightChangeDays,
      historicalInitialWeightKg: initialWeight,
      historicalFinalWeightKg: finalWeight,
      ...(initialFatPercent !== undefined && { historicalInitialFatPercent: initialFatPercent }),
      ...(finalFatPercent !== undefined && { historicalFinalFatPercent: finalFatPercent }),
    },
    startMs: firstDay.getTime(),
    endMs: lastDay.getTime(),
  };
}
