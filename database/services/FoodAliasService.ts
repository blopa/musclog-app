import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import type FoodAlias from '@/database/models/FoodAlias';
import type Meal from '@/database/models/Meal';
import { fetchByIds } from '@/database/queryByIds';
import { FoodService } from '@/database/services/FoodService';
import { normalizeFoodName } from '@/utils/foodName';

export type FoodAliasPick = { name: string } & (
  { foodId: string; mealId?: never } | { mealId: string; foodId?: never }
);

export type RememberedPick = { kind: 'food' | 'meal'; id: string };

function fetchLiveAliases(keys: readonly string[]): Promise<FoodAlias[]> {
  return fetchByIds<FoodAlias>('food_aliases', 'alias', keys, Q.where('deleted_at', Q.eq(null)));
}

export class FoodAliasService {
  static async findPicks(names: readonly string[]): Promise<Map<string, RememberedPick>> {
    const aliases = await fetchLiveAliases(names.map(normalizeFoodName).filter(Boolean));
    const foods = await FoodService.getLiveFoodsByIds(
      aliases.flatMap(({ foodId, mealId }) => (mealId ? [] : [foodId]))
    );
    const meals = await fetchByIds<Meal>(
      'meals',
      'id',
      aliases.flatMap(({ mealId }) => mealId ?? []),
      Q.where('deleted_at', Q.eq(null))
    );
    const usableMeals = new Set(meals.filter((meal) => !meal.isArchived).map((meal) => meal.id));

    return new Map(
      aliases.flatMap(({ alias, foodId, mealId }): [string, RememberedPick][] => {
        if (mealId) {
          return usableMeals.has(mealId) ? [[alias, { kind: 'meal', id: mealId }]] : [];
        }

        return foods.get(foodId)?.canScaleByGrams ? [[alias, { kind: 'food', id: foodId }]] : [];
      })
    );
  }

  static async findFoodIds(names: readonly string[]): Promise<Map<string, string>> {
    const picks = await this.findPicks(names);

    return new Map(
      [...picks].flatMap(([alias, { kind, id }]) => (kind === 'food' ? [[alias, id] as const] : []))
    );
  }

  static async remember(picks: readonly FoodAliasPick[]): Promise<void> {
    const pickByKey = new Map(
      picks.map((pick) => [normalizeFoodName(pick.name), pick] as const).filter(([key]) => key)
    );

    if (pickByKey.size === 0) {
      return;
    }

    await database.write(async () => {
      const live = await fetchLiveAliases([...pickByKey.keys()]);
      const now = Date.now();
      const writes = [...pickByKey].map(([key, { foodId, mealId }]) => {
        const current = live.find((row) => row.alias === key);
        const point = (record: FoodAlias) => {
          record.foodId = foodId ?? '';
          record.mealId = mealId;
          record.updatedAt = now;
        };

        return current
          ? current.prepareUpdate(point)
          : database.get<FoodAlias>('food_aliases').prepareCreate((record) => {
              record.alias = key;
              record.createdAt = now;
              point(record);
            });
      });

      await database.batch(...writes);
    });
  }
}
