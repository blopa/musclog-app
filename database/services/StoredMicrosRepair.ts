import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import { decryptJson, decryptNumber, encryptJson } from '@/database/encryptionHelpers';
import type Food from '@/database/models/Food';
import type { MicrosData } from '@/database/models/Food';
import type NutritionLog from '@/database/models/NutritionLog';
import type SavedForLaterItem from '@/database/models/SavedForLaterItem';
import { chunked, MAX_BATCH_OPERATIONS } from '@/database/queryByIds';
import { yieldToUi } from '@/utils/flushLoadingPaint';
import {
  hasValueOverCeiling,
  repairStoredMicros,
  type StoredMicrosOwner,
} from '@/utils/storedMicrosRepair';

const SNAPSHOT_TABLES = ['nutrition_logs', 'saved_for_later_items'] as const;
const DECRYPTS_PER_UI_YIELD = 50;

type Snapshot = NutritionLog | SavedForLaterItem;

const ownerOf = (food: Food | undefined): StoredMicrosOwner => ({
  typedByHand: food !== undefined && (!food.source || food.source === 'user'),
  isPerServing: food?.nutritionBasis === 'per_serving',
});

async function snapshotMacros(row: Snapshot): Promise<StoredMicrosOwner['macros']> {
  const [protein, carbs, fat] = await Promise.all([
    decryptNumber(row.loggedProteinRaw),
    decryptNumber(row.loggedCarbsRaw),
    decryptNumber(row.loggedFatRaw),
  ]);

  return { protein, carbs, fat };
}

export class StoredMicrosRepair {
  static async run(): Promise<number> {
    const foods = await database.get<Food>('foods').query().fetch();
    const foodRepairs = foods.flatMap((food) => {
      const micros = repairStoredMicros(food.micros ?? {}, { ...ownerOf(food), macros: food });

      return micros ? [{ food, micros }] : [];
    });
    const foodsById = new Map(foods.map((food) => [food.id, food]));
    const snapshotRepairs: { row: Snapshot; cipher: string }[] = [];
    let decrypted = 0;
    for (const table of SNAPSHOT_TABLES) {
      const rows = await database
        .get<Snapshot>(table)
        .query(Q.where('logged_micros_json', Q.notEq(null)))
        .fetch();

      for (const row of rows) {
        if (!row.loggedMicrosRaw) {
          continue;
        }

        decrypted += 1;
        if (decrypted % DECRYPTS_PER_UI_YIELD === 0) {
          await yieldToUi();
        }

        const stored = (await decryptJson(row.loggedMicrosRaw)) as MicrosData;
        const owner = ownerOf(foodsById.get(row.foodId ?? ''));
        const macros = hasValueOverCeiling(stored, owner) ? await snapshotMacros(row) : undefined;
        const micros = repairStoredMicros(stored, { ...owner, macros });
        if (micros) {
          snapshotRepairs.push({ row, cipher: await encryptJson({ ...micros }) });
        }
      }
    }

    if (foodRepairs.length === 0 && snapshotRepairs.length === 0) {
      return 0;
    }

    const repairedAt = Date.now();
    return await database.write(async () => {
      const updates = [
        ...foodRepairs.map(({ food, micros }) =>
          food.prepareUpdate((record) => {
            record.micros = micros;
            record.updatedAt = repairedAt;
          })
        ),
        ...snapshotRepairs.map(({ row, cipher }) =>
          row.prepareUpdate((record) => {
            record.loggedMicrosRaw = cipher;
            record.updatedAt = repairedAt;
          })
        ),
      ];

      for (const chunk of chunked(updates, MAX_BATCH_OPERATIONS)) {
        await database.batch(...chunk);
      }

      return updates.length;
    });
  }
}
