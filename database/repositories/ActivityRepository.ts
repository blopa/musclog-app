import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import type NutritionLog from '@/database/models/NutritionLog';
import type UserMetric from '@/database/models/UserMetric';
import type WorkoutLog from '@/database/models/WorkoutLog';
import { FastedDayRepository } from '@/database/repositories/FastedDayRepository';
import { localDayStartFromUtcMs } from '@/utils/calendarDate';

export type LastActivity = {
  lastWorkoutAt: number | null;
  lastFoodAt: number | null;
  lastWeighInAt: number | null;
};

export class ActivityRepository {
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
      food[0]?.date ?? null,
      latestFast === null ? null : localDayStartFromUtcMs(latestFast),
    ].filter((value): value is number => value !== null);

    return {
      lastWorkoutAt: workout[0]?.completedAt ?? null,
      lastFoodAt: foodCandidates.length > 0 ? Math.max(...foodCandidates) : null,
      lastWeighInAt: weighIn[0]?.date ?? null,
    };
  }
}
