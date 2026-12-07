import { type Model, Q } from '@nozbe/watermelondb';

import Food from '@/database/models/Food';
import { fetchMapByIds } from '@/database/queryByIds';

export type FoodDensityUpdate = {
  foodId: string;
  gramsPerMl: number;
};

export function collapseDensities(
  entries: Iterable<{ foodId: string; gramsPerMl?: number }>
): FoodDensityUpdate[] {
  const byFoodId = new Map<string, number>();
  for (const { foodId, gramsPerMl } of entries) {
    if (gramsPerMl !== undefined) {
      byFoodId.set(foodId, gramsPerMl);
    }
  }

  return [...byFoodId].map(([foodId, gramsPerMl]) => ({ foodId, gramsPerMl }));
}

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

  return collapseDensities(densities).flatMap(({ foodId, gramsPerMl }) => {
    const update = planFoodDensityUpdate(foods.get(foodId), gramsPerMl, now);
    return update ? [update] : [];
  });
}
