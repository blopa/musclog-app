import { Q, type Query } from '@nozbe/watermelondb';

import { database } from '@/database';
import { dayRangeClauses } from '@/database/dayKeyQuery';
import type Food from '@/database/models/Food';
import type NutritionLog from '@/database/models/NutritionLog';
import type { MealType } from '@/database/models/NutritionLog';
import { NutritionService } from '@/database/services/NutritionService';
import { dayKeyRange, dayKeyRangeForLocalDate, utcDayKeyFromLocalDate } from '@/utils/calendarDate';

export type DailyNutrients = Awaited<ReturnType<typeof NutritionService.getDailyNutrients>>;
export type RangeNutrients = Awaited<ReturnType<typeof NutritionService.getRangeNutrients>>;
export type RecentFoodEntries = { food: Food; lastGramWeight: number }[];
export type RecentLogEntries = Awaited<ReturnType<typeof NutritionService.getRecentNutritionLogs>>;

export type NutritionLogsRequest =
  | { mode: 'daily'; date: Date }
  | { mode: 'range'; startDate: Date; endDate: Date }
  | { mode: 'recent'; limit: number; date?: Date; mealType?: MealType }
  | { mode: 'recent-logs'; limit: number; date?: Date };

export type NutritionLogsData =
  | { mode: 'daily'; logs: NutritionLog[]; dailyNutrients: DailyNutrients; totalCount: number }
  | { mode: 'range'; logs: NutritionLog[]; rangeNutrients: RangeNutrients }
  | { mode: 'recent'; recentFoods: RecentFoodEntries }
  | { mode: 'recent-logs'; recentNutritionLogs: RecentLogEntries };

const NO_MEAL_NUTRIENTS = { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, alcohol: 0 };

const EMPTY_DAILY_NUTRIENTS: DailyNutrients = {
  ...NO_MEAL_NUTRIENTS,
  byMealType: {
    breakfast: { ...NO_MEAL_NUTRIENTS },
    lunch: { ...NO_MEAL_NUTRIENTS },
    dinner: { ...NO_MEAL_NUTRIENTS },
    snack: { ...NO_MEAL_NUTRIENTS },
    other: { ...NO_MEAL_NUTRIENTS },
  },
};

const EMPTY_RANGE_NUTRIENTS: RangeNutrients = {
  ...NO_MEAL_NUTRIENTS,
  dailyAverages: { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 },
};

const EMPTY_NUTRITION_LOGS: Record<NutritionLogsRequest['mode'], NutritionLogsData> = {
  daily: { mode: 'daily', logs: [], dailyNutrients: EMPTY_DAILY_NUTRIENTS, totalCount: 0 },
  range: { mode: 'range', logs: [], rangeNutrients: EMPTY_RANGE_NUTRIENTS },
  recent: { mode: 'recent', recentFoods: [] },
  'recent-logs': { mode: 'recent-logs', recentNutritionLogs: [] },
};

export function emptyNutritionLogs(mode: NutritionLogsRequest['mode']): NutritionLogsData {
  return EMPTY_NUTRITION_LOGS[mode];
}

function newestFirst(a: NutritionLog, b: NutritionLog): number {
  return b.date - a.date || b.createdAt - a.createdAt || b.id.localeCompare(a.id);
}

async function countLiveNutritionLogs(): Promise<number> {
  const count = () =>
    database
      .get<NutritionLog>('nutrition_logs')
      .query(Q.where('deleted_at', Q.eq(null)))
      .fetchCount();

  try {
    return await count();
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    const isResetError =
      message.includes('database is being reset') || message.includes('underlyingAdapter');
    if (!isResetError) {
      throw error;
    }

    await new Promise((resolve) => setTimeout(resolve, 200));
    return count();
  }
}

export async function readNutritionLogs(request: NutritionLogsRequest): Promise<NutritionLogsData> {
  switch (request.mode) {
    case 'daily': {
      const logs = [...(await NutritionService.getNutritionLogsForDate(request.date))].sort(
        newestFirst
      );
      const dailyNutrients = await NutritionService.getDailyNutrients(request.date);
      const totalCount = await countLiveNutritionLogs();

      return { mode: request.mode, logs, dailyNutrients, totalCount };
    }

    case 'range': {
      const logs = [
        ...(await NutritionService.getNutritionLogsForDateRange(
          request.startDate,
          request.endDate
        )),
      ].sort(newestFirst);
      const rangeNutrients = await NutritionService.getRangeNutrients(
        request.startDate,
        request.endDate
      );

      return { mode: request.mode, logs, rangeNutrients };
    }

    case 'recent':
      return {
        mode: request.mode,
        recentFoods: await NutritionService.getRecentFoods(
          request.limit,
          request.date,
          request.mealType
        ),
      };
    case 'recent-logs':
      return {
        mode: request.mode,
        recentNutritionLogs: await NutritionService.getRecentNutritionLogs(
          request.limit,
          request.date
        ),
      };
  }
}

export function observedNutritionLogsQuery(request: NutritionLogsRequest): Query<NutritionLog> {
  const query = database
    .get<NutritionLog>('nutrition_logs')
    .query(Q.where('deleted_at', Q.eq(null)));

  switch (request.mode) {
    case 'daily':
      return query.extend(...dayRangeClauses(dayKeyRangeForLocalDate(request.date)));
    case 'range':
      return query.extend(
        ...dayRangeClauses(
          dayKeyRange(
            utcDayKeyFromLocalDate(request.startDate),
            utcDayKeyFromLocalDate(request.endDate)
          )
        )
      );
    case 'recent':
    case 'recent-logs':
      return request.date
        ? query.extend(...dayRangeClauses(dayKeyRangeForLocalDate(request.date)))
        : query;
  }
}
