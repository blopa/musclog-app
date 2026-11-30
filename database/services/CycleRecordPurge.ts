import type { Model } from '@nozbe/watermelondb';
import { Q } from '@nozbe/watermelondb';

import { commitPrepared } from '@/database/commitPrepared';
import { database } from '@/database/database-instance';

export const CYCLE_RECORD_TABLES = [
  'cycle_periods',
  'cycle_day_logs',
  'cycle_contexts',
  'menstrual_cycles',
] as const;

export class CycleRecordPurge {
  static async purgeDeleted(): Promise<number> {
    const deleted = Q.where('deleted_at', Q.notEq(null));
    const counts = await Promise.all(
      CYCLE_RECORD_TABLES.map((table) => database.get(table).query(deleted).fetchCount())
    );
    if (counts.every((count) => count === 0)) {
      return 0;
    }

    return database.write(async () => {
      const records: Model[] = (
        await Promise.all(
          CYCLE_RECORD_TABLES.map((table) => database.get(table).query(deleted).fetch())
        )
      ).flat();
      await commitPrepared(database, records, () =>
        records.map((record) => record.prepareDestroyPermanently())
      );

      return records.length;
    });
  }
}
