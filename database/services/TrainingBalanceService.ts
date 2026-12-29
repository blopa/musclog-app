import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import type WorkoutLog from '@/database/models/WorkoutLog';
import { MuscleLoadRepository } from '@/database/repositories/MuscleLoadRepository';
import { TrainingWeekRepository } from '@/database/repositories/TrainingWeekRepository';
import { MS_PER_SOLAR_DAY } from '@/utils/calendarDate';
import { isCardioActivity } from '@/utils/cardioEnergy';
import { trainingRules } from '@/utils/rules/training';
import type {
  TimeWindow,
  TrainingBalanceCardioEntry,
  TrainingBalanceSet,
} from '@/utils/trainingBalance/types';

export type TrainingBalanceData = {
  sets: TrainingBalanceSet[];
  cardio: TrainingBalanceCardioEntry[];
  lighterWindows: TimeWindow[];
  now: number;
};

async function fetchCardio(since: number): Promise<TrainingBalanceCardioEntry[]> {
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

export class TrainingBalanceService {
  static async fetchData(now: number = Date.now()): Promise<TrainingBalanceData> {
    const { maxLookbackWeeks, recentDays } = trainingRules.trainingBalance;
    const lastSessionAgeWeeks = maxLookbackWeeks;
    const setsSince = now - (lastSessionAgeWeeks + maxLookbackWeeks) * 7 * MS_PER_SOLAR_DAY;

    const [sets, cardio, lighterWindows] = await Promise.all([
      MuscleLoadRepository.fetchSetsSince(setsSince),
      fetchCardio(now - (recentDays + 1) * MS_PER_SOLAR_DAY),
      TrainingWeekRepository.lighterWeekWindows(),
    ]);

    return { sets, cardio, lighterWindows, now };
  }
}
