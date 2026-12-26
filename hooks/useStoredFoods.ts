import { Q } from '@nozbe/watermelondb';
import { useCallback, useEffect, useState } from 'react';

import type Food from '@/database/models/Food';
import type Meal from '@/database/models/Meal';
import { fetchByIds } from '@/database/queryByIds';
import { FoodService } from '@/database/services/FoodService';

export type StoredFoodSummary = { name: string; isAiGenerated: boolean; food?: Food };

const NO_FOODS: ReadonlyMap<string, StoredFoodSummary> = new Map();

type StoredReference = { foodId?: string; mealId?: string };

type LoadedFoods = { idList: string; foods: ReadonlyMap<string, StoredFoodSummary> };

const idListOf = (ids: readonly (string | undefined)[]) =>
  [...new Set(ids.flatMap((id) => (id ? [id] : [])))].sort().join(',');

export function useStoredFoods(
  items: readonly StoredReference[]
): (item: StoredReference) => StoredFoodSummary | undefined {
  const [loaded, setLoaded] = useState<LoadedFoods>({ idList: '', foods: NO_FOODS });
  const foodIds = idListOf(items.map((item) => item.foodId));
  const mealIds = idListOf(items.map((item) => item.mealId));
  const idList = foodIds || mealIds ? `${foodIds}|${mealIds}` : '';

  useEffect(() => {
    if (!idList) {
      return;
    }

    let cancelled = false;
    void Promise.all([
      FoodService.getLiveFoodsByIds(foodIds ? foodIds.split(',') : []),
      mealIds
        ? fetchByIds<Meal>('meals', 'id', mealIds.split(','), Q.where('deleted_at', Q.eq(null)))
        : [],
    ]).then(([foods, meals]) => {
      if (cancelled) {
        return;
      }

      setLoaded({
        idList,
        foods: new Map<string, StoredFoodSummary>([
          ...[...foods].map(
            ([id, food]) =>
              [id, { name: food.name, isAiGenerated: food.isAiGenerated, food }] as const
          ),
          ...meals.map(
            (meal) => [meal.id, { name: meal.name ?? '', isAiGenerated: false }] as const
          ),
        ]),
      });
    });

    return () => {
      cancelled = true;
    };
  }, [idList, foodIds, mealIds]);

  const foods = idList && loaded.idList === idList ? loaded.foods : NO_FOODS;

  return useCallback(({ foodId, mealId }) => foods.get(mealId ?? foodId ?? ''), [foods]);
}
