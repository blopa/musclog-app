import { useEffect, useState } from 'react';

import { FoodService } from '@/database/services/FoodService';

export type StoredFoodSummary = { name: string; isAiGenerated: boolean };

export function useStoredFoods(
  items: readonly { foodId?: string }[]
): ReadonlyMap<string, StoredFoodSummary> {
  const [foods, setFoods] = useState<ReadonlyMap<string, StoredFoodSummary>>(() => new Map());
  const idList = [...new Set(items.flatMap((item) => (item.foodId ? [item.foodId] : [])))]
    .sort()
    .join(',');

  useEffect(() => {
    if (!idList) {
      return;
    }

    let cancelled = false;
    void Promise.all(
      idList.split(',').map(async (id) => {
        const food = await FoodService.getFoodById(id);

        return food
          ? ([id, { name: food.name, isAiGenerated: food.isAiGenerated }] as const)
          : null;
      })
    ).then((entries) => {
      if (!cancelled) {
        setFoods(new Map(entries.flatMap((entry) => (entry ? [entry] : []))));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [idList]);

  return foods;
}
