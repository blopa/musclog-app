import { useEffect, useState } from 'react';

import { FoodService } from '@/database/services/FoodService';

export type StoredFoodSummary = { name: string; isAiGenerated: boolean };

const NO_FOODS: ReadonlyMap<string, StoredFoodSummary> = new Map();

type LoadedFoods = { idList: string; foods: ReadonlyMap<string, StoredFoodSummary> };

export function useStoredFoods(
  items: readonly { foodId?: string }[]
): ReadonlyMap<string, StoredFoodSummary> {
  const [loaded, setLoaded] = useState<LoadedFoods>({ idList: '', foods: NO_FOODS });
  const idList = [...new Set(items.flatMap((item) => (item.foodId ? [item.foodId] : [])))]
    .sort()
    .join(',');

  useEffect(() => {
    if (!idList) {
      return;
    }

    let cancelled = false;
    void FoodService.getLiveFoodsByIds(idList.split(',')).then((byId) => {
      if (cancelled) {
        return;
      }

      setLoaded({
        idList,
        foods: new Map(
          [...byId].map(([id, food]) => [
            id,
            { name: food.name, isAiGenerated: food.isAiGenerated },
          ])
        ),
      });
    });

    return () => {
      cancelled = true;
    };
  }, [idList]);

  return idList && loaded.idList === idList ? loaded.foods : NO_FOODS;
}
