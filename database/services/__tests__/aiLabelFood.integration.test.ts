jest.mock('@/widgets/resetWidgets', () => ({ resetWidgets: jest.fn(async () => {}) }));
import '@/database/services/__tests__/cycleTestSetup';

import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import type Food from '@/database/models/Food';
import type FoodFoodPortion from '@/database/models/FoodFoodPortion';
import { FoodMealTrackingActionService } from '@/database/services/FoodMealTrackingActionService';
import { FoodService } from '@/database/services/FoodService';
import { labelEstimateToProduct } from '@/utils/aiLabelProduct';

const BARCODE = '3017620425035';

const muesli = () =>
  labelEstimateToProduct({
    name: 'Muesli',
    kcal: 368,
    protein: 10,
    carbs: 60,
    fat: 8,
    fiber: 8,
    grams: 100,
    barcode: BARCODE,
  });

const save = (
  productFromSearch = muesli(),
  editedOverrides: Record<string, string> | null = null
) =>
  FoodMealTrackingActionService.createFoodFromExternalProduct({
    productFromSearch,
    productDetails: null,
    refetchedProductDetails: null,
    barcode: null,
    matchedPortion: null,
    isFavorite: false,
    nutrition: {
      nutritionalData: {
        calories: 368,
        protein: 10,
        carbs: 68,
        fat: 8,
        fiber: 8,
        sugar: 0,
        saturatedFat: 0,
        sodium: 0,
      },
      effectiveMicrosPer100g: { sugar: 0, saturatedFat: 0, sodium: 0 },
      editedOverrides: editedOverrides as never,
    },
  });

const liveFoods = () =>
  database
    .get<Food>('foods')
    .query(Q.where('deleted_at', Q.eq(null)))
    .fetch();

describe('saving a food from an AI nutrition-label scan', () => {
  it('saves an AI food with its label values, per 100 g and no label fields dumped into micros', async () => {
    const food = await save();

    expect(food.source).toBe('ai');
    expect(food.isAiGenerated).toBe(true);
    expect(food.name).toBe('Muesli');
    expect(food.barcode).toBe(BARCODE);
    expect(food.calories).toBe(368);
    expect(food.carbs).toBe(68);
    expect(food.nutritionBasis).toBe('per_100g');
    const filled = Object.entries(food.micros ?? {}).filter(([, value]) => value !== undefined);
    expect(filled.map(([key]) => key).sort()).toEqual(['saturatedFat', 'sodium', 'sugar']);

    const links = await database
      .get<FoodFoodPortion>('food_food_portions')
      .query(
        Q.where('food_id', food.id),
        Q.where('is_default', true),
        Q.where('deleted_at', Q.eq(null))
      )
      .fetch();
    expect(links).toHaveLength(1);
  });

  it('finds the saved food by its barcode', async () => {
    const food = await save();

    const found = await FoodService.getFoodByBarcode(BARCODE);

    expect(found?.id).toBe(food.id);
  });

  it('saves a second product with the same barcode without one, and the barcode still finds the first', async () => {
    const first = await save();
    const second = await save();

    expect(second.id).not.toBe(first.id);
    expect(second.barcode).toBeFalsy();
    expect((await FoodService.getFoodByBarcode(BARCODE))?.id).toBe(first.id);
  });

  it('gives the barcode to a new label product once the first food is deleted', async () => {
    const first = await save();
    await FoodService.deleteFood(first.id);

    const again = await save();

    expect(again.barcode).toBe(BARCODE);
    expect((await FoodService.getFoodByBarcode(BARCODE))?.id).toBe(again.id);
    expect(await liveFoods()).toHaveLength(1);
  });

  it('saves the edited name over the scanned one', async () => {
    const food = await save(muesli(), { name: 'My muesli' });

    expect(food.name).toBe('My muesli');
  });
});
