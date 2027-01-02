import { type Model, Q, type Query } from '@nozbe/watermelondb';
import { endOfDay, startOfDay } from 'date-fns';
import type { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

import type { ActivityHeatmapSource } from '@/constants/settings';
import { database } from '@/database/database-instance';
import { dayRangeClauses } from '@/database/dayKeyQuery';
import type NutritionLog from '@/database/models/NutritionLog';
import type WorkoutLog from '@/database/models/WorkoutLog';
import type { ActivityHeatmapDay } from '@/utils/activityHeatmap';
import { nutritionHeatmapDays, workoutHeatmapDays } from '@/utils/activityHeatmapData';
import { utcDayKeyFromLocalDate } from '@/utils/calendarDate';
import { getDayStartMinutes } from '@/utils/foodClock';
import { foodDayKeyRange } from '@/utils/foodDay';

type SourceRead = {
  observe: () => Observable<ActivityHeatmapDay[]>;
  fetch: () => Promise<ActivityHeatmapDay[]>;
};

function sourceRead<T extends Model>({
  query,
  watchedColumns,
  toDays,
}: {
  query: Query<T>;
  watchedColumns?: string[];
  toDays: (records: T[]) => ActivityHeatmapDay[];
}): SourceRead {
  return {
    observe: () =>
      (watchedColumns ? query.observeWithColumns(watchedColumns) : query.observe()).pipe(
        map(toDays)
      ),
    fetch: async () => toDays(await query.fetch()),
  };
}

const SOURCE_READERS: Record<
  ActivityHeatmapSource,
  (startDate: Date, endDate: Date, dayStartMinutes: number) => SourceRead
> = {
  workouts: (startDate, endDate) =>
    sourceRead({
      query: database
        .get<WorkoutLog>('workout_logs')
        .query(
          Q.where('completed_at', Q.notEq(null)),
          Q.where('deleted_at', Q.eq(null)),
          Q.where('started_at', Q.gte(startOfDay(startDate).getTime())),
          Q.where('started_at', Q.lte(endOfDay(endDate).getTime()))
        ),
      toDays: (logs) => workoutHeatmapDays(logs.map((log) => log.startedAt)),
    }),

  nutrition: (startDate, endDate, dayStartMinutes) => {
    const range = foodDayKeyRange(
      utcDayKeyFromLocalDate(startDate),
      utcDayKeyFromLocalDate(endDate),
      { dayStartMinutes }
    );

    return sourceRead({
      query: database
        .get<NutritionLog>('nutrition_logs')
        .query(Q.where('deleted_at', Q.eq(null)), ...dayRangeClauses(range)),
      watchedColumns: ['type', 'date', 'timezone'],
      toDays: (logs) => nutritionHeatmapDays(range.filterRecords(logs), dayStartMinutes),
    });
  },
};

export class ActivityHeatmapRepository {
  static observeDays(
    source: ActivityHeatmapSource,
    startDate: Date,
    endDate: Date,
    dayStartMinutes: number = getDayStartMinutes()
  ): Observable<ActivityHeatmapDay[]> {
    return SOURCE_READERS[source](startDate, endDate, dayStartMinutes).observe();
  }

  static async fetchDays(
    source: ActivityHeatmapSource,
    startDate: Date,
    endDate: Date
  ): Promise<ActivityHeatmapDay[]> {
    return SOURCE_READERS[source](startDate, endDate, getDayStartMinutes()).fetch();
  }
}
