import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import type Food from '@/database/models/Food';
import type FoodAlias from '@/database/models/FoodAlias';
import { fetchByIds, fetchMapByIds } from '@/database/queryByIds';
import { normalizeFoodName } from '@/utils/foodName';

export type PickedFood = { name: string; foodId: string };

function fetchLiveAliases(keys: readonly string[]): Promise<FoodAlias[]> {
  return fetchByIds<FoodAlias>('food_aliases', 'alias', keys, Q.where('deleted_at', Q.eq(null)));
}

export class FoodAliasService {
  static async findFoodIds(names: readonly string[]): Promise<Map<string, string>> {
    const aliases = await fetchLiveAliases(names.map(normalizeFoodName).filter(Boolean));
    const foods = await fetchMapByIds<Food>(
      'foods',
      'id',
      aliases.map(({ foodId }) => foodId),
      Q.where('deleted_at', Q.eq(null))
    );

    return new Map(
      aliases.flatMap(({ alias, foodId }) => {
        const food = foods.get(foodId);

        return food && food.resolvedNutritionBasis !== 'per_serving'
          ? [[alias, foodId] as const]
          : [];
      })
    );
  }

  static async remember(picks: readonly PickedFood[]): Promise<void> {
    const foodIdByKey = new Map(
      picks
        .map(({ name, foodId }) => [normalizeFoodName(name), foodId] as const)
        .filter(([key]) => key)
    );
    if (foodIdByKey.size === 0) {
      return;
    }

    await database.write(async () => {
      const live = await fetchLiveAliases([...foodIdByKey.keys()]);
      const now = Date.now();
      const writes = [...foodIdByKey].map(([key, foodId]) => {
        const current = live.find((row) => row.alias === key);

        return current
          ? current.prepareUpdate((record) => {
              record.foodId = foodId;
              record.updatedAt = now;
            })
          : database.get<FoodAlias>('food_aliases').prepareCreate((record) => {
              record.alias = key;
              record.foodId = foodId;
              record.createdAt = now;
              record.updatedAt = now;
            });
      });

      await database.batch(...writes);
    });
  }
}
