import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import Food, { type MicrosData } from '@/database/models/Food';
import { chunked, fetchByIds, MAX_BATCH_OPERATIONS } from '@/database/queryByIds';
import { usdaRowsByExternalId } from '@/database/services/foundationFoodRecords';
import { isUntouched } from '@/utils/bundledText';
import {
  EXTERNAL_MICRO_SOURCES,
  isExternalMicroSource,
  UNSTATED_WHEN_ZERO_MICRO_KEYS,
} from '@/utils/foodMicrosPolicy';
import { repairUsdaSeedMicros } from '@/utils/foundationFoodSeed';

function repairExternalMicros(stored: MicrosData): MicrosData | undefined {
  const zeros = UNSTATED_WHEN_ZERO_MICRO_KEYS.filter((key) => stored[key] === 0);
  if (zeros.length === 0) {
    return undefined;
  }

  const micros = { ...stored };
  for (const key of zeros) {
    delete micros[key];
  }

  return micros;
}

export class FoodMicrosRepair {
  static async run(): Promise<number> {
    const seedRows = usdaRowsByExternalId();

    const [external, foundation] = await Promise.all([
      database
        .get<Food>('foods')
        .query(
          Q.or(
            Q.where('source', Q.oneOf([...EXTERNAL_MICRO_SOURCES])),
            Q.where('is_ai_generated', true)
          ),
          Q.where('deleted_at', Q.eq(null))
        )
        .fetch(),
      fetchByIds<Food>(
        'foods',
        'external_id',
        [...seedRows.keys()],
        Q.where('source', 'foundation'),
        Q.where('deleted_at', Q.eq(null))
      ),
    ]);

    const repairs = [
      ...external
        .filter((food) => isExternalMicroSource(food.source, food.isAiGenerated))
        .flatMap((food) => {
          const micros = repairExternalMicros(food.micros ?? {});
          return micros ? [{ food, micros }] : [];
        }),
      ...foundation.flatMap((food) => {
        const row = food.externalId ? seedRows.get(food.externalId) : undefined;
        if (!row) {
          return [];
        }

        const micros = repairUsdaSeedMicros(food.micros ?? {}, row);
        return micros ? [{ food, micros }] : [];
      }),
    ];

    if (repairs.length === 0) {
      return 0;
    }

    const now = Date.now();
    return await database.write(async () => {
      const updates = repairs.map(({ food, micros }) => {
        const untouched = isUntouched(food);

        return food.prepareUpdate((record) => {
          record.micros = micros;
          record.updatedAt = untouched ? record.createdAt : now;
        });
      });

      for (const chunk of chunked(updates, MAX_BATCH_OPERATIONS)) {
        await database.batch(...chunk);
      }

      return updates.length;
    });
  }
}
