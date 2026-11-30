import { useEffect, useState } from 'react';

import { FoodService } from '@/database/services/FoodService';

export function useStoredFoodName(foodId: string | undefined): string | undefined {
  const [stored, setStored] = useState<{ id: string; name?: string } | null>(null);

  useEffect(() => {
    if (!foodId) {
      return;
    }

    let cancelled = false;
    void FoodService.getFoodById(foodId).then((food) => {
      if (!cancelled) {
        setStored({ id: foodId, name: food?.name });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [foodId]);

  return stored && stored.id === foodId ? stored.name : undefined;
}
