import { Q } from '@nozbe/watermelondb';

import { chunked, MAX_BATCH_OPERATIONS } from '@/database/chunkedQuery';
import { commitPrepared } from '@/database/commitPrepared';
import { database } from '@/database/database-instance';
import type UserMetric from '@/database/models/UserMetric';
import type UserMetricsNote from '@/database/models/UserMetricsNote';
import { fetchByIds } from '@/database/queryByIds';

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
      for (const metricChunk of chunked(rows, MAX_BATCH_OPERATIONS)) {
        const notes = await fetchByIds<UserMetricsNote>(
          'user_metrics_notes',
          'user_metric_id',
          metricChunk.map((row) => row.id)
        );

        for (const noteChunk of chunked(notes, MAX_BATCH_OPERATIONS)) {
          await commitPrepared(database, noteChunk, () =>
            noteChunk.map((note) => note.prepareDestroyPermanently())
          );
        }

        await commitPrepared(database, metricChunk, () =>
          metricChunk.map((row) => row.prepareDestroyPermanently())
        );
      }

      return rows.length;
    });
  }
}
