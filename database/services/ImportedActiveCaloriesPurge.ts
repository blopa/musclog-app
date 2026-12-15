import { Q } from '@nozbe/watermelondb';

import { commitPrepared } from '@/database/commitPrepared';
import { database } from '@/database/database-instance';
import type UserMetric from '@/database/models/UserMetric';
import type UserMetricsNote from '@/database/models/UserMetricsNote';
import { chunked, fetchByIds, MAX_BATCH_OPERATIONS } from '@/database/queryByIds';

const importedActiveCalories = () =>
  database
    .get<UserMetric>('user_metrics')
    .query(Q.where('type', 'active_calories_burned'), Q.where('external_id', Q.notEq(null)));

export class ImportedActiveCaloriesPurge {
  static async run(): Promise<number> {
    if ((await importedActiveCalories().fetchCount()) === 0) {
      return 0;
    }

    return database.write(async () => {
      const rows = await importedActiveCalories().fetch();
      const notes = await fetchByIds<UserMetricsNote>(
        'user_metrics_notes',
        'user_metric_id',
        rows.map((row) => row.id)
      );

      for (const chunk of chunked([...rows, ...notes], MAX_BATCH_OPERATIONS)) {
        await commitPrepared(database, chunk, () =>
          chunk.map((record) => record.prepareDestroyPermanently())
        );
      }

      return rows.length;
    });
  }
}
