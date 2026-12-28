import { type Model, Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import { decryptJson, decryptNumber, encryptJson } from '@/database/encryptionHelpers';
import type { MicrosData } from '@/database/models/Food';
import type NutritionLog from '@/database/models/NutritionLog';
import { chunked, MAX_BATCH_OPERATIONS } from '@/database/queryByIds';
import { yieldToUi } from '@/utils/flushLoadingPaint';
import {
  isOneXDiaryMicros,
  type OneXDiaryEntry,
  planOneXDiaryRepair,
} from '@/utils/oneXDiaryRepair';

const TABLES_THE_UPGRADE_NEVER_BACKDATES = ['settings', 'food_portions', 'muscles'] as const;
const ENTRIES_PER_UI_YIELD = 50;

async function databaseBirth(): Promise<number | undefined> {
  const firstRows = await Promise.all(
    TABLES_THE_UPGRADE_NEVER_BACKDATES.map((table) =>
      database
        .get<Model & { createdAt: number }>(table)
        .query(Q.where('created_at', Q.gt(0)), Q.sortBy('created_at', Q.asc), Q.take(1))
        .fetch()
    )
  );
  const births = firstRows.flatMap(([row]) => (row ? [row.createdAt] : []));

  return births.length > 0 ? Math.min(...births) : undefined;
}

export class OneXDiaryRepair {
  static async run(): Promise<number> {
    const birth = await databaseBirth();
    if (birth === undefined) {
      return 0;
    }

    const logs = await database
      .get<NutritionLog>('nutrition_logs')
      .query(
        Q.where('logged_micros_json', Q.notEq(null)),
        Q.where('portion_id', Q.eq(null)),
        Q.where('created_at', Q.lt(birth))
      )
      .fetch();

    const candidates: { log: NutritionLog; entry: OneXDiaryEntry }[] = [];
    for (const [index, log] of logs.entries()) {
      if (index % ENTRIES_PER_UI_YIELD === 0) {
        await yieldToUi();
      }

      if (!log.loggedMicrosRaw || !(log.amount > 0) || log.snapshotBasis === 'per_serving') {
        continue;
      }

      const micros = (await decryptJson(log.loggedMicrosRaw)) as MicrosData;
      if (!isOneXDiaryMicros(micros)) {
        continue;
      }

      const [carbs, fat] = await Promise.all([
        decryptNumber(log.loggedCarbsRaw),
        decryptNumber(log.loggedFatRaw),
      ]);
      candidates.push({ log, entry: { micros, grams: log.amount, carbs, fat } });
    }

    const plan = planOneXDiaryRepair(candidates.map(({ entry }) => entry));
    const repairs: { log: NutritionLog; cipher: string }[] = [];
    for (const [index, { log }] of candidates.entries()) {
      if (index % ENTRIES_PER_UI_YIELD === 0) {
        await yieldToUi();
      }

      const micros = plan[index];
      if (micros) {
        repairs.push({ log, cipher: await encryptJson({ ...micros }) });
      }
    }

    if (repairs.length === 0) {
      return 0;
    }

    const repairedAt = Date.now();
    return await database.write(async () => {
      const updates = repairs.map(({ log, cipher }) =>
        log.prepareUpdate((record) => {
          record.loggedMicrosRaw = cipher;
          record.updatedAt = repairedAt;
        })
      );

      for (const chunk of chunked(updates, MAX_BATCH_OPERATIONS)) {
        await database.batch(...chunk);
      }

      return updates.length;
    });
  }
}
