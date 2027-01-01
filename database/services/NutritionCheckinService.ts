import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import { dayRangeClauses } from '@/database/dayKeyQuery';
import type NutritionCheckin from '@/database/models/NutritionCheckin';
import type { CheckinStatus } from '@/database/models/NutritionCheckin';
import type NutritionGoal from '@/database/models/NutritionGoal';
import type NutritionLog from '@/database/models/NutritionLog';
import type UserMetric from '@/database/models/UserMetric';
import type WorkoutLog from '@/database/models/WorkoutLog';
import { addFastedZeroDaysToMap } from '@/database/nutritionDayCoverage';
import {
  dayKeyRange,
  dayStartInTimezone,
  MS_PER_SOLAR_DAY,
  utcNormalizedDayKey,
} from '@/utils/calendarDate';
import { foodDayKey, foodDayKeyRange } from '@/utils/foodDay';
import { getTimezoneAt } from '@/utils/timezone';
import {
  averagePointsByDay,
  calculateTrendWeightSeries,
  TREND_WEIGHT_WARMUP_DAYS,
  trendWeightAtOrBefore,
  type WeightPoint,
} from '@/utils/trendWeight';
import { storedWeightToKg } from '@/utils/unitConversion';

export interface NutritionCheckinInput {
  checkinDate: number;
  targetWeight: number;
  targetBodyFat?: number | null;
  targetBmi?: number | null;
  targetFfmi?: number | null;
  status?: CheckinStatus;
  timezone?: string;
}

export interface CheckinMetrics {
  scaleWeightAverage: number;
  trendWeight: number;
  targetWeightDelta: number;
  avgCalories: number;
  consistency: number;
  avgBodyFat: number | null;
  activeMinutes: number;
  activeMinutesTrend: number | null;
  dailyWeights: number[];
  workoutsCount: number;
  weekInfo: { current: number; total: number };
  status: 'ahead' | 'onTrack' | 'behind';
  hasEnoughData: boolean;
  hasTrendData: boolean;
}

export class NutritionCheckinService {
  static async getByGoalId(nutritionGoalId: string): Promise<NutritionCheckin[]> {
    return await database
      .get<NutritionCheckin>('nutrition_checkins')
      .query(
        Q.where('nutrition_goal_id', nutritionGoalId),
        Q.where('deleted_at', Q.eq(null)),
        Q.sortBy('checkin_date', Q.asc)
      )
      .fetch();
  }

  static async getById(id: string): Promise<NutritionCheckin | null> {
    const rows = await database
      .get<NutritionCheckin>('nutrition_checkins')
      .query(Q.where('id', id), Q.where('deleted_at', Q.eq(null)))
      .fetch();
    return rows.length > 0 ? rows[0] : null;
  }

  static async getHistory(limit?: number, offset?: number): Promise<NutritionCheckin[]> {
    let query = database
      .get<NutritionCheckin>('nutrition_checkins')
      .query(Q.where('deleted_at', Q.eq(null)), Q.sortBy('checkin_date', Q.desc));

    if (limit) {
      if (offset !== undefined && offset !== null && offset > 0) {
        query = query.extend(Q.skip(offset), Q.take(limit));
      } else {
        query = query.extend(Q.take(limit));
      }
    }

    return await query.fetch();
  }

  static async getPastHistory(
    limit: number,
    now: number = Date.now()
  ): Promise<NutritionCheckin[]> {
    return database
      .get<NutritionCheckin>('nutrition_checkins')
      .query(
        Q.where('deleted_at', Q.eq(null)),
        Q.where('checkin_date', Q.lte(now)),
        Q.sortBy('checkin_date', Q.desc),
        Q.take(limit)
      )
      .fetch();
  }

  static async getCheckinMetrics(checkin: NutritionCheckin): Promise<CheckinMetrics> {
    const tz = checkin.timezone;

    const periodEnd = dayStartInTimezone(checkin.checkinDate, tz);
    const periodStart = periodEnd - 7 * MS_PER_SOLAR_DAY;
    const prevPeriodStart = periodEnd - 14 * MS_PER_SOLAR_DAY;

    const periodEndKey = utcNormalizedDayKey(checkin.checkinDate, tz);
    const periodStartKey = periodEndKey - 7 * MS_PER_SOLAR_DAY;

    const dayIndexInPeriod = (recordDate: number, timezone: string | null | undefined): number =>
      Math.round((utcNormalizedDayKey(recordDate, timezone) - periodStartKey) / MS_PER_SOLAR_DAY);

    const allCheckins = await NutritionCheckinService.getByGoalId(checkin.nutritionGoalId);
    const currentIndex = allCheckins.findIndex((c) => c.id === checkin.id);
    const weekInfo = {
      current: currentIndex >= 0 ? currentIndex + 1 : allCheckins.length,
      total: allCheckins.length,
    };

    const range = dayKeyRange(periodStartKey, periodEndKey, { inclusiveEnd: false });
    const weightRange = dayKeyRange(
      periodStartKey - TREND_WEIGHT_WARMUP_DAYS * MS_PER_SOLAR_DAY,
      periodEndKey,
      { inclusiveEnd: false }
    );

    const weightMetricsRaw = await database
      .get<UserMetric>('user_metrics')
      .query(
        Q.where('type', 'weight'),
        ...dayRangeClauses(weightRange),
        Q.where('deleted_at', Q.eq(null)),
        Q.sortBy('date', Q.asc)
      )
      .fetch();

    const weightMetrics = weightRange.filterRecords(weightMetricsRaw);

    const observedWeights: WeightPoint[] = [];
    const currentWeightsInPeriod: WeightPoint[] = [];
    for (const metric of weightMetrics) {
      const { value, unit } = await metric.getDecrypted();
      const valueKg = storedWeightToKg(value, unit);
      observedWeights.push({
        date: utcNormalizedDayKey(metric.date, metric.timezone),
        value: valueKg,
      });
      const dayIndex = dayIndexInPeriod(metric.date, metric.timezone);
      if (dayIndex >= 0 && dayIndex < 7) {
        currentWeightsInPeriod.push({ date: dayIndex, value: valueKg });
      }
    }

    const dailyWeights: number[] = Array(7).fill(0);
    for (const { date: dayIndex, value } of averagePointsByDay(currentWeightsInPeriod)) {
      dailyWeights[dayIndex] = value;
    }

    const scaleWeightAverage =
      currentWeightsInPeriod.length > 0
        ? currentWeightsInPeriod.reduce((sum, point) => sum + point.value, 0) /
          currentWeightsInPeriod.length
        : checkin.targetWeight;
    const trendSeries = calculateTrendWeightSeries(observedWeights);
    const hasTrendData = new Set(observedWeights.map((point) => point.date)).size >= 2;
    const trendPoint = trendWeightAtOrBefore(trendSeries, periodEndKey);
    const trendWeight = trendPoint?.value ?? scaleWeightAverage;
    const targetWeightDelta = trendWeight - checkin.targetWeight;

    const bodyFatMetricsRaw = await database
      .get<UserMetric>('user_metrics')
      .query(
        Q.where('type', 'body_fat'),
        ...dayRangeClauses(range),
        Q.where('deleted_at', Q.eq(null))
      )
      .fetch();

    const bodyFatMetrics = range.filterRecords(bodyFatMetricsRaw);

    let avgBodyFat: number | null = null;
    if (bodyFatMetrics.length > 0) {
      const bodyFatValues = await Promise.all(
        bodyFatMetrics.map(async (m) => (await m.getDecrypted()).value)
      );
      avgBodyFat = bodyFatValues.reduce((a: number, b: number) => a + b, 0) / bodyFatValues.length;
    }

    const foodRange = foodDayKeyRange(periodStartKey, periodEndKey, { inclusiveEnd: false });
    const nutritionLogsRaw = await database
      .get<NutritionLog>('nutrition_logs')
      .query(...dayRangeClauses(foodRange), Q.where('deleted_at', Q.eq(null)))
      .fetch();

    const nutritionLogs = foodRange.filterRecords(nutritionLogsRaw);

    const caloriesByDay = new Map<number, number>();
    for (const log of nutritionLogs) {
      const snapshot = await log.getDecryptedSnapshot();
      const dayKey = foodDayKey(log.date, log.timezone);
      caloriesByDay.set(dayKey, (caloriesByDay.get(dayKey) ?? 0) + (snapshot.loggedCalories ?? 0));
    }

    await addFastedZeroDaysToMap(caloriesByDay, range, 0);

    const daysWithLogs = caloriesByDay.size;
    const totalCalories = Array.from(caloriesByDay.values()).reduce((a, b) => a + b, 0);
    const avgCalories = daysWithLogs > 0 ? Math.round(totalCalories / daysWithLogs) : 0;
    const consistency = Math.round((daysWithLogs / 7) * 100);

    const workoutLogs = await database
      .get<WorkoutLog>('workout_logs')
      .query(
        Q.where('started_at', Q.between(periodStart, periodEnd)),
        Q.where('deleted_at', Q.eq(null))
      )
      .fetch();

    const workoutsCount = workoutLogs.length;
    const activeMinutes = workoutLogs.reduce((sum, w) => {
      if (w.completedAt && w.startedAt) {
        return sum + Math.round((w.completedAt - w.startedAt) / 60000);
      }

      return sum;
    }, 0);

    const prevWorkoutLogs = await database
      .get<WorkoutLog>('workout_logs')
      .query(
        Q.where('started_at', Q.between(prevPeriodStart, periodStart)),
        Q.where('deleted_at', Q.eq(null))
      )
      .fetch();

    const prevActiveMinutes = prevWorkoutLogs.reduce((sum, w) => {
      if (w.completedAt && w.startedAt) {
        return sum + Math.round((w.completedAt - w.startedAt) / 60000);
      }

      return sum;
    }, 0);

    const activeMinutesTrend =
      prevWorkoutLogs.length > 0 ? activeMinutes - prevActiveMinutes : null;

    const threshold = checkin.targetWeight * 0.005;
    let status: 'ahead' | 'onTrack' | 'behind';
    if (Math.abs(targetWeightDelta) <= threshold) {
      status = 'onTrack';
    } else if (
      targetWeightDelta *
        ((
          await database
            .get<NutritionGoal>('nutrition_goals')
            .find(checkin.nutritionGoalId)
            .catch(() => null)
        )?.eatingPhase === 'bulk'
          ? -1
          : 1) <
      0
    ) {
      status = 'ahead';
    } else {
      status = 'behind';
    }

    const hasEnoughData = currentWeightsInPeriod.length >= 3 && daysWithLogs >= 3;

    return {
      scaleWeightAverage,
      trendWeight,
      targetWeightDelta,
      avgCalories,
      consistency,
      avgBodyFat,
      activeMinutes,
      activeMinutesTrend,
      dailyWeights,
      workoutsCount,
      weekInfo,
      status,
      hasEnoughData,
      hasTrendData,
    };
  }

  static async create(
    nutritionGoalId: string,
    data: NutritionCheckinInput
  ): Promise<NutritionCheckin> {
    return await database.write(async () => {
      const now = Date.now();
      return await database.get<NutritionCheckin>('nutrition_checkins').create((r) => {
        r.nutritionGoalId = nutritionGoalId;
        r.checkinDate = data.checkinDate;
        r.timezone = data.timezone ?? getTimezoneAt(data.checkinDate);
        r.targetWeight = data.targetWeight;
        r.targetBodyFat = data.targetBodyFat ?? null;
        r.targetBmi = data.targetBmi ?? null;
        r.targetFfmi = data.targetFfmi ?? null;
        r.status = data.status ?? 'pending';
        r.createdAt = now;
        r.updatedAt = now;
      });
    });
  }

  static async createBatch(
    nutritionGoalId: string,
    checkins: NutritionCheckinInput[]
  ): Promise<NutritionCheckin[]> {
    if (checkins.length === 0) {
      return [];
    }

    return await database.write(async () => {
      const now = Date.now();
      const collection = database.get<NutritionCheckin>('nutrition_checkins');

      const preparedRecords = checkins.map((data) =>
        collection.prepareCreate((r) => {
          r.nutritionGoalId = nutritionGoalId;
          r.checkinDate = data.checkinDate;
          r.timezone = data.timezone ?? getTimezoneAt(data.checkinDate);
          r.targetWeight = data.targetWeight;
          r.targetBodyFat = data.targetBodyFat ?? null;
          r.targetBmi = data.targetBmi ?? null;
          r.targetFfmi = data.targetFfmi ?? null;
          r.status = data.status ?? 'pending';
          r.createdAt = now;
          r.updatedAt = now;
        })
      );

      await database.batch(...preparedRecords);
      return preparedRecords;
    });
  }

  static async update(
    id: string,
    updates: Partial<NutritionCheckinInput>
  ): Promise<NutritionCheckin> {
    return await database.write(async () => {
      const checkin = await database.get<NutritionCheckin>('nutrition_checkins').find(id);

      if (checkin.deletedAt) {
        throw new Error('Cannot update deleted check-in');
      }

      await checkin.update((record) => {
        if (updates.checkinDate !== undefined) {
          record.checkinDate = updates.checkinDate;
        }

        if (updates.targetWeight !== undefined) {
          record.targetWeight = updates.targetWeight;
        }

        if (updates.targetBodyFat !== undefined) {
          record.targetBodyFat = updates.targetBodyFat;
        }

        if (updates.targetBmi !== undefined) {
          record.targetBmi = updates.targetBmi;
        }

        if (updates.targetFfmi !== undefined) {
          record.targetFfmi = updates.targetFfmi;
        }

        if (updates.status !== undefined) {
          record.status = updates.status;
        }

        if (updates.timezone !== undefined) {
          record.timezone = updates.timezone;
        }

        record.updatedAt = Date.now();
      });

      return checkin;
    });
  }

  static async delete(id: string): Promise<void> {
    await database.write(async (writer) => {
      const checkin = await database.get<NutritionCheckin>('nutrition_checkins').find(id);
      // markAsDeleted is a @writer, so it has to join this transaction via callWriter
      // rather than nest a new one (which would stall the queue).
      await writer.callWriter(() => checkin.markAsDeleted());
    });
  }

  static async deleteByGoalId(goalId: string, pendingOnly = false): Promise<void> {
    await database.write(async (writer) => {
      const checkins = await database
        .get<NutritionCheckin>('nutrition_checkins')
        .query(Q.where('nutrition_goal_id', goalId), Q.where('deleted_at', Q.eq(null)))
        .fetch();

      for (const checkin of checkins) {
        if (pendingOnly && checkin.status !== 'pending') {
          continue;
        }

        await writer.callWriter(() => checkin.markAsDeleted());
      }
    });
  }
}
