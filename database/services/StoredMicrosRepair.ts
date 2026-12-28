import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import { decryptJson, encryptJson } from '@/database/encryptionHelpers';
import type Food from '@/database/models/Food';
import type { MicrosData } from '@/database/models/Food';
import type NutritionLog from '@/database/models/NutritionLog';
import type SavedForLaterItem from '@/database/models/SavedForLaterItem';
import { chunked, fetchByIds, MAX_BATCH_OPERATIONS } from '@/database/queryByIds';
import { yieldToUi } from '@/utils/flushLoadingPaint';
import { repairStoredMicros, type StoredMicrosOwner } from '@/utils/storedMicrosRepair';

const SNAPSHOT_TABLES = ['nutrition_logs', 'saved_for_later_items'] as const;
const DECRYPTS_PER_UI_YIELD = 50;

type Snapshot = NutritionLog | SavedForLaterItem;

const ownerOf = (food: Food): StoredMicrosOwner => ({
  typedByHand: !food.source || food.source === 'user',
  isPerServing: food.nutritionBasis === 'per_serving',
});

export class StoredMicrosRepair {
  static async run(): Promise<number> {
    const foods = await database.get<Food>('foods').query().fetch();
    const foodRepairs = foods.flatMap((food) => {
      const micros = repairStoredMicros(food.micros ?? {}, ownerOf(food));

      return micros ? [{ food, micros }] : [];
    });
    if (foodRepairs.length === 0) {
      return 0;
    }

    const repairedById = new Map(foodRepairs.map(({ food }) => [food.id, food]));
    const snapshotRepairs: { row: Snapshot; cipher: string }[] = [];
    let decrypted = 0;
    for (const table of SNAPSHOT_TABLES) {
      const rows = await fetchByIds<Snapshot>(
        table,
        'food_id',
        [...repairedById.keys()],
        Q.where('logged_micros_json', Q.notEq(null))
      );

      for (const row of rows) {
        const food = repairedById.get(row.foodId ?? '');
        if (!food || !row.loggedMicrosRaw) {
          continue;
        }

        decrypted += 1;
        if (decrypted % DECRYPTS_PER_UI_YIELD === 0) {
          await yieldToUi();
        }

        const stored = (await decryptJson(row.loggedMicrosRaw)) as MicrosData;
        const micros = repairStoredMicros(stored, ownerOf(food));
        if (micros) {
          snapshotRepairs.push({ row, cipher: await encryptJson({ ...micros }) });
        }
      }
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
