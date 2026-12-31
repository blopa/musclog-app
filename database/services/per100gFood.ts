import { Q } from '@nozbe/watermelondb';

import { barcodeCondition, barcodeLookupCandidates } from '@/database/barcodeQuery';
import { database } from '@/database/database-instance';
import Food from '@/database/models/Food';
import FoodFoodPortion from '@/database/models/FoodFoodPortion';
import FoodPortion from '@/database/models/FoodPortion';
import type { EditedFoodOverrides } from '@/types/foodEditing';
import type { MicrosData } from '@/utils/microsData';
import { overrideText } from '@/utils/productIdentity';

import { FoodPortionService } from './FoodPortionService';

export type Per100gNutrition = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number;
  sugar?: number;
  saturatedFat?: number;
  sodium?: number;
  micros?: MicrosData;
  isFavorite?: boolean;
};

export type Per100gFoodDetails = Pick<Food, 'name' | 'source'> &
  Partial<
    Pick<
      Food,
      | 'brand'
      | 'barcode'
      | 'description'
      | 'externalId'
      | 'imageUrl'
      | 'isAiGenerated'
      | 'nutriscore'
      | 'ecoscore'
      | 'novaGroup'
      | 'labels'
    >
  >;

export type FoodCreationOverrides = Pick<
  EditedFoodOverrides,
  'name' | 'brand' | 'barcode' | 'description' | 'imageUrl' | 'isFavorite'
>;

type Per100gFoodOptions = {
  portion?: FoodPortion | null;
  overrides?: FoodCreationOverrides;
  measures?: readonly { name: string; gramWeight: number }[];
  skipTakenBarcode?: boolean;
};

function withOverrides(
  details: Per100gFoodDetails,
  overrides: FoodCreationOverrides = {}
): Per100gFoodDetails {
  return {
    ...details,
    name: overrides.name?.trim() || details.name,
    brand: overrideText(overrides.brand, details.brand),
    barcode: overrideText(overrides.barcode, details.barcode),
    description: overrideText(overrides.description, details.description),
    imageUrl: overrideText(overrides.imageUrl, details.imageUrl),
  };
}

function withoutEmpty<T extends object>(values: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(values).filter(([, value]) => value !== undefined && value !== null)
  ) as Partial<T>;
}

export async function createPer100gFood(
  sourceDetails: Per100gFoodDetails,
  nutrition: Per100gNutrition,
  { portion, overrides, measures = [], skipTakenBarcode = false }: Per100gFoodOptions = {}
): Promise<Food> {
  const details = withOverrides(sourceDetails, overrides);
  const defaultPortion =
    portion ??
    (await FoodPortionService.createFoodPortion('100g', 100, 'scale', 'basic', {
      kind: 'mass',
      scope: 'global',
    }));

  return await database.write(async () => {
    const now = Date.now();
    const foods = database.get<Food>('foods');
    const portions = database.get<FoodPortion>('food_portions');
    const links = database.get<FoodFoodPortion>('food_food_portions');
    const barcodeCandidates =
      skipTakenBarcode && details.barcode ? barcodeLookupCandidates(details.barcode) : [];
    const barcodeIsTaken =
      barcodeCandidates.length > 0 &&
      (await foods
        .query(Q.where('deleted_at', Q.eq(null)), barcodeCondition(barcodeCandidates))
        .fetchCount()) > 0;

    const food = foods.prepareCreate((record) => {
      Object.assign(
        record,
        withoutEmpty({ ...details, barcode: barcodeIsTaken ? undefined : details.barcode })
      );
      record.isAiGenerated = details.isAiGenerated ?? false;
      record.calories = Math.max(0, nutrition.calories);
      record.protein = Math.max(0, nutrition.protein);
      record.carbs = Math.max(0, nutrition.carbs);
      record.fat = Math.max(0, nutrition.fat);
      record.fiber = Math.max(0, nutrition.fiber || 0);
      record.micros = withoutEmpty<MicrosData>({
        sugar: nutrition.sugar,
        saturatedFat: nutrition.saturatedFat,
        sodium: nutrition.sodium,
        ...nutrition.micros,
      });
      record.isFavorite = overrides?.isFavorite ?? nutrition.isFavorite ?? false;
      record.nutritionBasis = 'per_100g';
      record.createdAt = now;
      record.updatedAt = now;
    });

    const link = (portionId: string, isDefault: boolean) =>
      links.prepareCreate((record) => {
        record.foodId = food.id;
        record.foodPortionId = portionId;
        record.isDefault = isDefault;
        record.createdAt = now;
        record.updatedAt = now;
      });

    const measurePortions = measures.map((measure) =>
      portions.prepareCreate((record) => {
        record.name = measure.name;
        record.gramWeight = measure.gramWeight;
        record.source = 'custom';
        record.kind = 'mass';
        record.scope = 'private';
        record.ownerType = 'food';
        record.ownerId = food.id;
        record.createdAt = now;
        record.updatedAt = now;
      })
    );

    await database.batch(
      food,
      link(defaultPortion.id, true),
      ...measurePortions,
      ...measurePortions.map((measurePortion) => link(measurePortion.id, false))
    );

    return food;
  });
}
