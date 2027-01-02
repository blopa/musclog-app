import { Q } from '@nozbe/watermelondb';

import { chunked, MAX_BATCH_OPERATIONS } from '@/database/chunkedQuery';
import { database } from '@/database/database-instance';
import Food from '@/database/models/Food';
import { fetchByIds } from '@/database/queryByIds';
import { FOUNDATION_FOOD_DENSITY_IDS, foundationFoodDensity } from '@/utils/foodDensity';

export class FoodDensityBackfill {
  static async run(): Promise<number> {
    return await database.write(async () => {
      const foods = await fetchByIds<Food>(
        'foods',
        'external_id',
        FOUNDATION_FOOD_DENSITY_IDS,
        Q.where('source', 'foundation'),
        Q.where('deleted_at', Q.eq(null)),
        Q.where('grams_per_ml', Q.eq(null))
      );

      const now = Date.now();
      const updates = foods.flatMap((food) => {
        const gramsPerMl = foundationFoodDensity(food.externalId);
        if (gramsPerMl === undefined || food.gramsPerMl != null) {
          return [];
        }

        return [
          food.prepareUpdate((record) => {
            record.gramsPerMl = gramsPerMl;
            record.updatedAt = now;
          }),
        ];
      });

      for (const chunk of chunked(updates, MAX_BATCH_OPERATIONS)) {
        await database.batch(...chunk);
      }

      return updates.length;
    });
  }
}
