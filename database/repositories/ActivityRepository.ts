import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import { dayRangeClauses } from '@/database/dayKeyQuery';
import type NutritionLog from '@/database/models/NutritionLog';
import type UserMetric from '@/database/models/UserMetric';
import type WorkoutLog from '@/database/models/WorkoutLog';
import { FastedDayRepository } from '@/database/repositories/FastedDayRepository';
import {
  combineLocalDateAndTime,
  localDayStartFromUtcMs,
  utcDayKeyFromLocalDate,
  wallClockDateInTimezone,
} from '@/utils/calendarDate';
import { foodDayDate, foodDayKeyRange } from '@/utils/foodDay';

export type LastActivity = {
  lastWorkoutAt: number | null;
  lastFoodAt: number | null;
  lastWeighInAt: number | null;
};

function foodDayInstant(log: NutritionLog): number {
  return combineLocalDateAndTime(
    foodDayDate(log.date, log.timezone),
    wallClockDateInTimezone(log.date, log.timezone)
  ).getTime();
}

export class ActivityRepository {
  private static workoutRangeClauses(from: number, to: number): Q.Clause[] {
    return [
      Q.where('completed_at', Q.gte(from)),
      Q.where('completed_at', Q.lt(to)),
      Q.where('deleted_at', Q.eq(null)),
    ];
  }

  static async countWorkoutsBetween(from: number, to: number): Promise<number> {
    if (to <= from) {
      return 0;
    }

    return database
      .get<WorkoutLog>('workout_logs')
      .query(...this.workoutRangeClauses(from, to))
      .fetchCount();
  }

  static async foodAtBetween(from: number, to: number): Promise<number[]> {
    if (to <= from) {
      return [];
    }

    const days = foodDayKeyRange(
      utcDayKeyFromLocalDate(new Date(from)),
      utcDayKeyFromLocalDate(new Date(to - 1))
    );
    const food = await database
      .get<NutritionLog>('nutrition_logs')
      .query(...dayRangeClauses(days), Q.where('deleted_at', Q.eq(null)))
      .fetch();

    return days.filterRecords(food).map(foodDayInstant);
  }

  static async between(from: number, to: number) {
    if (to <= from) {
      return { workouts: [], foodAt: [] };
    }

    const [workouts, foodAt] = await Promise.all([
      database
        .get<WorkoutLog>('workout_logs')
        .query(...this.workoutRangeClauses(from, to))
        .fetch(),
      this.foodAtBetween(from, to),
    ]);

    return { workouts, foodAt };
  }

  static async lastActivity(): Promise<LastActivity> {
    const [workout, food, weighIn, fastedKeys] = await Promise.all([
      database
        .get<WorkoutLog>('workout_logs')
        .query(
          Q.where('completed_at', Q.notEq(null)),
          Q.where('deleted_at', Q.eq(null)),
          Q.sortBy('completed_at', Q.desc),
          Q.take(1)
        )
        .fetch(),
      database
        .get<NutritionLog>('nutrition_logs')
        .query(Q.where('deleted_at', Q.eq(null)), Q.sortBy('date', Q.desc), Q.take(1))
        .fetch(),
      database
        .get<UserMetric>('user_metrics')
        .query(
          Q.where('type', 'weight'),
          Q.where('deleted_at', Q.eq(null)),
          Q.sortBy('date', Q.desc),
          Q.take(1)
        )
        .fetch(),
      FastedDayRepository.getAllFastedDayKeys(),
    ]);

    const latestFast = fastedKeys.size > 0 ? Math.max(...fastedKeys) : null;
    const foodCandidates = [
      food[0] ? foodDayInstant(food[0]) : null,
      latestFast === null ? null : localDayStartFromUtcMs(latestFast),
    ].filter((value): value is number => value !== null);

    return {
      lastWorkoutAt: workout[0]?.completedAt ?? null,
      lastFoodAt: foodCandidates.length > 0 ? Math.max(...foodCandidates) : null,
      lastWeighInAt: weighIn[0]?.date ?? null,
    };
  }
}
