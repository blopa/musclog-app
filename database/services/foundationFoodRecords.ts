import usdaFoundationFoods from '@/data/usda_foundation_foods.json';
import { database } from '@/database/database-instance';
import type Food from '@/database/models/Food';
import type FoodFoodPortion from '@/database/models/FoodFoodPortion';
import type FoodPortion from '@/database/models/FoodPortion';
import { FoodPortionService } from '@/database/services/FoodPortionService';
import i18n from '@/lang/lang';
import { foundationFoodDensity } from '@/utils/foodDensity';
import { type FoundationFoodSeed, type FoundationFoodSeedRow } from '@/utils/foundationFoodSeed';

export async function foundationFoodPortion(): Promise<FoodPortion> {
  return (
    (await FoodPortionService.get100gPortion()) ??
    (await FoodPortionService.getOrCreatePortion(
      i18n.t('food.portions.100g'),
      100,
      'scale',
      'basic',
      { kind: 'mass', scope: 'global' }
    ))
  );
}

export function usdaRowsByExternalId(): Map<string, FoundationFoodSeedRow> {
  const rows = new Map<string, FoundationFoodSeedRow>();
  for (const row of usdaFoundationFoods as FoundationFoodSeedRow[]) {
    const externalId = String(row.external_id ?? '');
    if (externalId && !rows.has(externalId)) {
      rows.set(externalId, row);
    }
  }

  return rows;
}

export function applyFoundationFoodSeed(record: Food, seed: FoundationFoodSeed): void {
  record.name = seed.name;
  record.description = seed.description;
  record.barcode = seed.barcode;
  record.calories = seed.calories;
  record.protein = seed.protein;
  record.carbs = seed.carbs;
  record.fat = seed.fat;
  record.fiber = seed.fiber;
  record.micros = seed.micros;
  record.gramsPerMl = foundationFoodDensity(seed.externalId);
}

export function prepareFoundationFood(
  seed: FoundationFoodSeed,
  portionId: string,
  now: number
): [Food, FoodFoodPortion] {
  const food = database.get<Food>('foods').prepareCreate((record) => {
    record.isAiGenerated = false;
    applyFoundationFoodSeed(record, seed);
    record.brand = undefined;
    record.externalId = seed.externalId;
    record.isFavorite = false;
    record.source = 'foundation';
    record.createdAt = now;
    record.updatedAt = now;
  });

  const link = database.get<FoodFoodPortion>('food_food_portions').prepareCreate((record) => {
    record.foodId = food.id;
    record.foodPortionId = portionId;
    record.isDefault = true;
    record.createdAt = now;
    record.updatedAt = now;
  });

  return [food, link];
}
