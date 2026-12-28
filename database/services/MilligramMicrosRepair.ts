import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import { decryptJson, encryptJson } from '@/database/encryptionHelpers';
import type Food from '@/database/models/Food';
import type { MicrosData } from '@/database/models/Food';
import type NutritionLog from '@/database/models/NutritionLog';
import type SavedForLaterItem from '@/database/models/SavedForLaterItem';
import { chunked, fetchByIds, MAX_BATCH_OPERATIONS } from '@/database/queryByIds';
import { isUntouched } from '@/utils/bundledText';
import { yieldToUi } from '@/utils/flushLoadingPaint';
import { repairMilligramsAsGrams } from '@/utils/mgAsGrams';
import { nutritionRules } from '@/utils/rules/nutrition';

const { storedMusclogSodiumAboveG } = nutritionRules.mgAsGrams;

const IMPORTED_SOURCES = ['openfood', 'usda', 'musclog'];
const SNAPSHOT_TABLES = ['nutrition_logs', 'saved_for_later_items'] as const;
const DECRYPTS_PER_UI_YIELD = 50;

type Snapshot = NutritionLog | SavedForLaterItem;

function foodSodiumLimit(food: Food): number | undefined {
  if (food.source !== 'musclog') {
    return undefined;
  }

  return isUntouched(food) ? 0 : storedMusclogSodiumAboveG;
}

function snapshotSodiumLimit(
  food: Food,
  sodium: number | undefined,
  foodSodiumInMg: number | undefined
): number | undefined {
  if (sodium !== undefined && sodium === foodSodiumInMg) {
    return 0;
  }

  return food.source === 'musclog' ? storedMusclogSodiumAboveG : undefined;
}

export class MilligramMicrosRepair {
  static async run(cutoffMs: number): Promise<number> {
    const foods = await database
      .get<Food>('foods')
      .query(Q.where('source', Q.oneOf(IMPORTED_SOURCES)))
      .fetch();
    const foodsById = new Map(foods.map((food) => [food.id, food]));
    const foodSodiumInMg = new Map<string, number>();

    const foodRepairs = foods.flatMap((food) => {
      const stored = food.micros ?? {};
      const micros =
        food.updatedAt < cutoffMs
          ? repairMilligramsAsGrams(stored, foodSodiumLimit(food))
          : undefined;
      if (!micros) {
        return [];
      }

      if (stored.sodium !== undefined && micros.sodium !== stored.sodium) {
        foodSodiumInMg.set(food.id, stored.sodium);
      }

      return [{ food, micros }];
    });

    const snapshotRepairs: { row: Snapshot; cipher: string }[] = [];
    let decrypted = 0;
    for (const table of SNAPSHOT_TABLES) {
      const rows = await fetchByIds<Snapshot>(
        table,
        'food_id',
        [...foodsById.keys()],
        Q.where('logged_micros_json', Q.notEq(null)),
        Q.where('updated_at', Q.lt(cutoffMs))
      );

      for (const row of rows) {
        const food = foodsById.get(row.foodId ?? '');
        if (!food || !row.loggedMicrosRaw) {
          continue;
        }

        decrypted += 1;
        if (decrypted % DECRYPTS_PER_UI_YIELD === 0) {
          await yieldToUi();
        }

        const stored = (await decryptJson(row.loggedMicrosRaw)) as MicrosData;
        const micros = repairMilligramsAsGrams(
          stored,
          snapshotSodiumLimit(food, stored.sodium, foodSodiumInMg.get(food.id))
        );
        if (micros) {
          snapshotRepairs.push({ row, cipher: await encryptJson({ ...micros }) });
        }
      }
    }

    if (foodRepairs.length === 0 && snapshotRepairs.length === 0) {
      return 0;
    }

    const repairedAt = Math.max(Date.now(), cutoffMs);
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
