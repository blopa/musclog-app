import type Food from '@/database/models/Food';
import type FoodPortion from '@/database/models/FoodPortion';
import type NutritionGoal from '@/database/models/NutritionGoal';
import type NutritionLog from '@/database/models/NutritionLog';
import type User from '@/database/models/User';
import type UserMetric from '@/database/models/UserMetric';
import { fetchMapByIds } from '@/database/queryByIds';
import {
  dietQualityFingerprint,
  readCachedDietQuality,
  writeCachedDietQuality,
} from '@/database/services/dietQualityCache';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { NutritionService } from '@/database/services/NutritionService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { UserService } from '@/database/services/UserService';
import { ageInYears, asBirthday } from '@/utils/ageGate';
import { calculationProfile } from '@/utils/calculationProfile';
import { localCalendarDayPlusDays, utcDayKeyFromLocalDate } from '@/utils/calendarDate';
import { evaluateDietQualityWithTrend } from '@/utils/dietQuality/scoreDietQuality';
import type {
  DietQualityFoodEntry,
  DietQualityProfile,
  DietQualityWeeklyComparison,
} from '@/utils/dietQuality/types';
import { flushLoadingPaint, yieldToUi } from '@/utils/flushLoadingPaint';
import { foodDayKey, foodToday } from '@/utils/foodDay';
import { proteinReferenceWeightKg } from '@/utils/nutritionCalculator';
import { nutritionRules } from '@/utils/rules/nutrition';

export type DietQualityWindowData = {
  entries: DietQualityFoodEntry[];
  currentWindowDayKeys: number[];
  previousWindowDayKeys: number[];
  profile: DietQualityProfile;
};

export interface DietQualityWindows {
  currentWindowDayKeys: number[];
  previousWindowDayKeys: number[];
  startDate: Date;
  endDate: Date;
}

export function buildDietQualityWindows(
  now: Date,
  windowDays = nutritionRules.dietQuality.windowDays
): DietQualityWindows {
  const currentWindowDayKeys: number[] = [];
  for (let offset = windowDays; offset >= 1; offset--) {
    currentWindowDayKeys.push(utcDayKeyFromLocalDate(localCalendarDayPlusDays(now, -offset)));
  }

  const previousWindowDayKeys: number[] = [];
  for (let offset = 2 * windowDays; offset >= windowDays + 1; offset--) {
    previousWindowDayKeys.push(utcDayKeyFromLocalDate(localCalendarDayPlusDays(now, -offset)));
  }

  return {
    currentWindowDayKeys,
    previousWindowDayKeys,
    startDate: localCalendarDayPlusDays(now, -2 * windowDays),
    endDate: localCalendarDayPlusDays(now, -1),
  };
}

type DietQualityWindowRows = DietQualityWindows & {
  logs: NutritionLog[];
  foodsById: Map<string, Food>;
  portionsById: Map<string, FoodPortion>;
  user: User | null;
  weight: UserMetric | null;
  height: UserMetric | null;
  goal: NutritionGoal | null;
};

const DECRYPT_SLICE = 20;

const inFlight = new Map<string, Promise<DietQualityWeeklyComparison>>();

async function readWindowRows(now: Date): Promise<DietQualityWindowRows> {
  const windows = buildDietQualityWindows(foodToday(now));
  const [logs, user, weight, height, goal] = await Promise.all([
    NutritionService.getNutritionLogsForDateRange(windows.startDate, windows.endDate),
    UserService.getCurrentUser(),
    UserMetricService.getLatest('weight'),
    UserMetricService.getLatest('height'),
    NutritionGoalService.getCurrent(),
  ]);

  const uniqueFoodIds = [...new Set(logs.map((log) => log.foodId))];
  const uniquePortionIds = [...new Set(logs.flatMap((log) => log.portionId || []))];
  const [foodsById, portionsById] = await Promise.all([
    fetchMapByIds<Food>('foods', 'id', uniqueFoodIds),
    uniquePortionIds.length
      ? fetchMapByIds<FoodPortion>('food_portions', 'id', uniquePortionIds)
      : Promise.resolve(new Map<string, FoodPortion>()),
  ]);

  return { ...windows, logs, foodsById, portionsById, user, weight, height, goal };
}

async function decryptWindowRows(
  rows: DietQualityWindowRows,
  now: Date
): Promise<DietQualityWindowData> {
  const { currentWindowDayKeys, previousWindowDayKeys, logs, foodsById, portionsById } = rows;

  const toEntry = async (log: NutritionLog): Promise<DietQualityFoodEntry> => {
    const food = foodsById.get(log.foodId) ?? null;
    const portion = log.portionId ? (portionsById.get(log.portionId) ?? null) : null;
    const { calories, protein, carbs, fat, fiber, micros } = await log.getNutrientsAndMicros(
      food,
      portion
    );

    return {
      dayKey: foodDayKey(log.date, log.timezone),
      foodId: log.foodId,
      foodName: food?.name,
      foodSource: food?.source ?? null,
      isAiGenerated: Boolean(food?.isAiGenerated),
      calories,
      protein,
      carbs,
      fat,
      fiber,
      micros,
    };
  };

  const entries: DietQualityFoodEntry[] = [];

  for (let start = 0; start < logs.length; start += DECRYPT_SLICE) {
    entries.push(...(await Promise.all(logs.slice(start, start + DECRYPT_SLICE).map(toEntry))));
    await yieldToUi();
  }

  const [latestWeightKg, latestHeightCm] = await Promise.all([
    UserMetricService.getLatestWeightKg(),
    UserMetricService.getLatestHeightCm(),
  ]);

  const birthday = asBirthday(rows.user?.dateOfBirth, now);
  const ageYears = birthday !== null ? ageInYears(birthday, now) : null;
  const goalWeightKg =
    rows.goal?.targetWeight && rows.goal.targetWeight > 0 ? rows.goal.targetWeight : undefined;
  const resolvedProteinReferenceWeightKg =
    latestWeightKg != null && Number.isFinite(latestWeightKg) && latestWeightKg > 0
      ? proteinReferenceWeightKg(latestWeightKg, {
          heightCm: latestHeightCm ?? undefined,
          goalWeightKg,
        })
      : null;

  return {
    entries,
    currentWindowDayKeys,
    previousWindowDayKeys,
    profile: {
      gender: calculationProfile(rows.user).gender,
      ageYears,
      proteinReferenceWeightKg: resolvedProteinReferenceWeightKg,
    },
  };
}

async function resolveComparison(
  fingerprint: string,
  rows: DietQualityWindowRows,
  now: Date
): Promise<DietQualityWeeklyComparison> {
  const cached = await readCachedDietQuality(fingerprint);

  if (cached) {
    return cached;
  }

  await flushLoadingPaint();
  const data = await decryptWindowRows(rows, now);
  const comparison = evaluateDietQualityWithTrend(
    data.entries,
    data.currentWindowDayKeys,
    data.previousWindowDayKeys,
    data.profile
  );
  await writeCachedDietQuality(fingerprint, comparison);

  return comparison;
}

export class DietQualityService {
  static async fetchWindowData(now: Date = new Date()): Promise<DietQualityWindowData> {
    return decryptWindowRows(await readWindowRows(now), now);
  }

  static async loadComparison(now: Date = new Date()): Promise<DietQualityWeeklyComparison> {
    const rows = await readWindowRows(now);
    const fingerprint = dietQualityFingerprint(utcDayKeyFromLocalDate(foodToday(now)), {
      logs: rows.logs,
      foods: [...rows.foodsById.values()],
      portions: [...rows.portionsById.values()],
      metrics: [rows.weight, rows.height],
      user: rows.user,
      goal: rows.goal,
    });
    const pending = inFlight.get(fingerprint);

    if (pending) {
      return pending;
    }

    const load = resolveComparison(fingerprint, rows, now).finally(() =>
      inFlight.delete(fingerprint)
    );
    inFlight.set(fingerprint, load);

    return load;
  }
}
