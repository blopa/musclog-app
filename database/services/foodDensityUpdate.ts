import { type Model, Q } from '@nozbe/watermelondb';

import Food from '@/database/models/Food';
import { fetchMapByIds } from '@/database/queryByIds';

export type FoodDensityUpdate = {
  foodId: string;
  gramsPerMl: number;
};

export function planFoodDensityUpdate(
  food: Food | null | undefined,
  gramsPerMl: number | undefined,
  now: number
): Model | null {
  if (!food || food.deletedAt || gramsPerMl === undefined || food.gramsPerMl === gramsPerMl) {
    return null;
  }

  return food.prepareUpdate((record) => {
    record.gramsPerMl = gramsPerMl;
    record.updatedAt = now;
  });
}

export async function planFoodDensityUpdates(
  densities: readonly FoodDensityUpdate[],
  now: number
): Promise<Model[]> {
  if (densities.length === 0) {
    return [];
  }

  const foods = await fetchMapByIds<Food>(
    'foods',
    'id',
    densities.map((density) => density.foodId),
    Q.where('deleted_at', Q.eq(null))
  );

  const seen = new Set<string>();
  const updates: Model[] = [];
  for (const density of densities) {
    if (seen.has(density.foodId)) {
      continue;
    }

    seen.add(density.foodId);
    const update = planFoodDensityUpdate(foods.get(density.foodId), density.gramsPerMl, now);
    if (update) {
      updates.push(update);
    }
  }

  return updates;
}
