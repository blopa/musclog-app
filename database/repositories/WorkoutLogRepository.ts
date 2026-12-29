import { Q, Query } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import WorkoutLog from '@/database/models/WorkoutLog';
import { isCardioActivity } from '@/utils/cardioEnergy';
import type { TrainingBalanceCardioEntry } from '@/utils/trainingBalance/types';

export class WorkoutLogRepository {
  static getActive(): Query<WorkoutLog> {
    return database
      .get<WorkoutLog>('workout_logs')
      .query(
        Q.where('completed_at', Q.eq(null)),
        Q.where('deleted_at', Q.eq(null)),
        Q.sortBy('started_at', Q.desc)
      );
  }

  static getCompleted(timeframe?: { startDate: number; endDate: number }): Query<WorkoutLog> {
    let query = database
      .get<WorkoutLog>('workout_logs')
      .query(
        Q.where('completed_at', Q.notEq(null)),
        Q.where('deleted_at', Q.eq(null)),
        Q.sortBy('started_at', Q.desc)
      );

    if (timeframe) {
      query = query.extend(
        Q.where('started_at', Q.gte(timeframe.startDate)),
        Q.where('started_at', Q.lte(timeframe.endDate))
      );
    }

    return query;
  }

  static async fetchCardioSince(since: number): Promise<TrainingBalanceCardioEntry[]> {
    const logs = await database
      .get<WorkoutLog>('workout_logs')
      .query(
        Q.where('type', 'cardio'),
        Q.where('completed_at', Q.notEq(null)),
        Q.where('deleted_at', Q.eq(null)),
        Q.where('started_at', Q.gte(since))
      )
      .fetch();

    return logs.flatMap((log) =>
      isCardioActivity(log.activity)
        ? [
            {
              startedAt: log.startedAt,
              completedAt: log.completedAt ?? log.startedAt,
              activity: log.activity,
              distanceM: log.distanceM ?? 0,
            },
          ]
        : []
    );
  }
}
