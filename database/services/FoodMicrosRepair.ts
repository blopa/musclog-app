import { Q } from '@nozbe/watermelondb';

import { commitPrepared } from '@/database/commitPrepared';
import { database } from '@/database/database-instance';
import Food from '@/database/models/Food';
import { fetchByIds } from '@/database/queryByIds';
import { usdaRowsByExternalId } from '@/database/services/foundationFoodRecords';
import { isUntouched } from '@/utils/bundledText';
import {
  dropUnstatedZeros,
  EXTERNAL_MICRO_SOURCES,
  isExternalMicroSource,
} from '@/utils/foodMicrosPolicy';
import { repairUsdaSeedMicros } from '@/utils/foundationFoodSeed';
import type { MicrosData } from '@/utils/microsData';

async function findRepairs(): Promise<{ food: Food; micros: MicrosData }[]> {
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

  return [
    ...external
      .filter((food) => isExternalMicroSource(food.source, food.isAiGenerated))
      .flatMap((food) => {
        const stored = food.micros ?? {};
        const micros = dropUnstatedZeros(stored);

        return micros === stored ? [] : [{ food, micros }];
      }),
    ...foundation.flatMap((food) => {
      const row = food.externalId ? seedRows.get(food.externalId) : undefined;
      const micros = row && repairUsdaSeedMicros(food.micros ?? {}, row);

      return micros ? [{ food, micros }] : [];
    }),
  ];
}

export class FoodMicrosRepair {
  static async run(): Promise<number> {
    if ((await findRepairs()).length === 0) {
      return 0;
    }

    return await database.write(async () => {
      const repairs = await findRepairs();
      const now = Date.now();
      await commitPrepared(
        database,
        repairs.map(({ food }) => food),
        () =>
          repairs.map(({ food, micros }) => {
            const untouched = isUntouched(food);

            return food.prepareUpdate((record) => {
              record.micros = micros;
              record.updatedAt = untouched ? record.createdAt : now;
            });
          })
      );

      return repairs.length;
    });
  }
}
