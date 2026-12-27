import type Food from '@/database/models/Food';
import type FoodPortion from '@/database/models/FoodPortion';
import type NutritionLog from '@/database/models/NutritionLog';
import { fetchMapByIds } from '@/database/queryByIds';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { NutritionService } from '@/database/services/NutritionService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { UserService } from '@/database/services/UserService';
import { ageInYears, asBirthday } from '@/utils/ageGate';
import { calculationProfile } from '@/utils/calculationProfile';
import {
  localCalendarDayPlusDays,
  utcDayKeyFromLocalDate,
  utcNormalizedDayKey,
} from '@/utils/calendarDate';
import type { DietQualityFoodEntry, DietQualityProfile } from '@/utils/dietQuality/types';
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

export class DietQualityRepository {
  static async fetchWindowData(now: Date = new Date()): Promise<DietQualityWindowData> {
    const { currentWindowDayKeys, previousWindowDayKeys, startDate, endDate } =
      buildDietQualityWindows(now);

    const [logs, user, latestWeightKg, latestHeightCm, goal] = await Promise.all([
      NutritionService.getNutritionLogsForDateRange(startDate, endDate),
      UserService.getCurrentUser(),
      UserMetricService.getLatestWeightKg(),
      UserMetricService.getLatestHeightCm(),
      NutritionGoalService.getCurrent(),
    ]);

    const allWindowDayKeys = new Set<number>([...previousWindowDayKeys, ...currentWindowDayKeys]);
    const windowLogs: { log: NutritionLog; dayKey: number }[] = [];
    for (const log of logs) {
      const dayKey = utcNormalizedDayKey(log.date, log.timezone);
      if (allWindowDayKeys.has(dayKey)) {
        windowLogs.push({ log, dayKey });
      }
    }

    const uniqueFoodIds = [...new Set(windowLogs.map(({ log }) => log.foodId))];
    const uniquePortionIds = [
      ...new Set(
        windowLogs.map(({ log }) => log.portionId).filter((id): id is string => Boolean(id))
      ),
    ];
    const [foodsById, portionsById] = await Promise.all([
      fetchMapByIds<Food>('foods', 'id', uniqueFoodIds),
      uniquePortionIds.length
        ? fetchMapByIds<FoodPortion>('food_portions', 'id', uniquePortionIds)
        : Promise.resolve(new Map<string, FoodPortion>()),
    ]);

    const entries: DietQualityFoodEntry[] = await Promise.all(
      windowLogs.map(async ({ log, dayKey }) => {
        const food = foodsById.get(log.foodId) ?? null;
        const portion = log.portionId ? (portionsById.get(log.portionId) ?? null) : null;
        const { calories, protein, carbs, fat, fiber, micros, fromSnapshotMicros } =
          await log.getNutrientsAndMicros(food, portion);

        return {
          dayKey,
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
          fromSnapshotMicros,
          currentFoodMicros: food?.micros,
        };
      })
    );

    const birthday = asBirthday(user?.dateOfBirth, now);
    const ageYears = birthday !== null ? ageInYears(birthday, now) : null;
    const goalWeightKg =
      goal?.targetWeight && goal.targetWeight > 0 ? goal.targetWeight : undefined;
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
        gender: calculationProfile(user).gender,
        ageYears,
        proteinReferenceWeightKg: resolvedProteinReferenceWeightKg,
      },
    };
  }
}
