import type Food from '@/database/models/Food';
import { FoodMealTrackingActionService } from '@/database/services/FoodMealTrackingActionService';
import { FoodService } from '@/database/services/FoodService';
import { NutritionService } from '@/database/services/NutritionService';
import type { UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import type { TrackMealIngredient } from '@/utils/coachNutritionTypes';

import { ingredientFromPickedFood, REFUSED_PICKS } from '../pickedFoodIngredient';

jest.mock('@/database/services/FoodService', () => ({
  FoodService: {
    getFoodByBarcode: jest.fn(),
    getFoodByExternalId: jest.fn(),
  },
}));

jest.mock('@/database/services/FoodMealTrackingActionService', () => ({
  FoodMealTrackingActionService: {
    createFoodFromExternalProduct: jest.fn(),
  },
}));

jest.mock('@/database/services/NutritionService', () => ({
  NutritionService: {
    normalizeAiMealIngredients: jest.fn(),
  },
}));

const mockedFoodService = FoodService as jest.Mocked<typeof FoodService>;
const mockedCreate = FoodMealTrackingActionService.createFoodFromExternalProduct as jest.Mock;
const mockedNormalize = NutritionService.normalizeAiMealIngredients as jest.Mock;

const ingredient: TrackMealIngredient = {
  name: 'oats',
  kcal: 100,
  carbs: 1,
  fat: 1,
  protein: 1,
  grams: 80,
};

function food(overrides: Partial<Food> & { id: string; resolvedNutritionBasis?: string }): Food {
  return {
    canScaleByGrams: overrides.resolvedNutritionBasis !== 'per_serving',
    ...overrides,
  } as unknown as Food;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockedNormalize.mockImplementation(async (items: Array<Record<string, unknown>>) =>
    items.map((item) => ({ ...item, kcal: 999 }))
  );
});

describe('ingredientFromPickedFood', () => {
  it('uses a saved local food without creating anything and keeps name, grams, and micros', async () => {
    const stored = food({
      id: 'food-1',
      resolvedNutritionBasis: 'per_100g',
      micros: { iron: 4, sodium: 12 },
    });
    const picked = {
      id: 'food-1',
      name: 'Rolled oats',
      source: 'local',
      _raw: stored,
    } as UnifiedFoodResult;

    const result = await ingredientFromPickedFood(ingredient, picked);

    expect(FoodMealTrackingActionService.createFoodFromExternalProduct).not.toHaveBeenCalled();
    expect(mockedNormalize).toHaveBeenCalledWith([{ ...ingredient, foodId: 'food-1' }]);
    expect(result).toEqual({
      ok: true,
      value: {
        row: expect.objectContaining({ foodId: 'food-1', name: 'oats', grams: 80 }),
        microsPer100g: { iron: 4, sodium: 12 },
      },
    });
  });

  it('exports the shared refused-pick error keys', () => {
    expect(REFUSED_PICKS).toEqual({
      perServing: 'food.estimateReview.perServing',
      noNutrition: 'food.estimateReview.noNutrition',
      mealUnusable: 'food.estimateReview.mealUnusable',
    });
  });

  it('refuses a per-serving local food', async () => {
    const picked = {
      id: 'food-2',
      name: 'Bar',
      source: 'local',
      _raw: food({ id: 'food-2', resolvedNutritionBasis: 'per_serving' }),
    } as UnifiedFoodResult;

    await expect(ingredientFromPickedFood(ingredient, picked)).resolves.toEqual({
      ok: false,
      reason: 'perServing',
    });
    expect(mockedNormalize).not.toHaveBeenCalled();
  });

  it('reuses an Open Food Facts product already saved by barcode', async () => {
    const saved = food({ id: 'saved-off', resolvedNutritionBasis: 'per_100g' });
    mockedFoodService.getFoodByBarcode.mockResolvedValue(saved);
    const picked = {
      id: '4006381333931',
      name: 'Oats',
      source: 'openfood',
      calories: 370,
      protein: 13,
      carbs: 60,
      fat: 7,
      _raw: { code: '4006381333931' },
    } as UnifiedFoodResult;

    const result = await ingredientFromPickedFood(ingredient, picked);

    expect(mockedFoodService.getFoodByBarcode).toHaveBeenCalledWith('4006381333931');
    expect(FoodMealTrackingActionService.createFoodFromExternalProduct).not.toHaveBeenCalled();
    expect(result.ok && result.value.row.foodId).toBe('saved-off');
  });

  it('creates a new Open Food Facts product once with per-100 g numbers', async () => {
    mockedFoodService.getFoodByBarcode.mockResolvedValue(null);
    mockedCreate.mockResolvedValue(food({ id: 'new-off', resolvedNutritionBasis: 'per_100g' }));
    const raw = {
      code: '5000000000001',
      product_name: 'Muesli',
      nutriments: {
        'energy-kcal_100g': 380,
        proteins_100g: 10,
        carbohydrates_100g: 65,
        fat_100g: 6,
      },
    };
    const picked = {
      id: '5000000000001',
      name: 'Muesli',
      source: 'openfood',
      calories: 380,
      protein: 10,
      carbs: 65,
      fat: 6,
      _raw: raw,
    } as UnifiedFoodResult;

    const result = await ingredientFromPickedFood(ingredient, picked);

    expect(FoodMealTrackingActionService.createFoodFromExternalProduct).toHaveBeenCalledTimes(1);
    const input = mockedCreate.mock.calls[0][0];
    expect(input.barcode).toBe('5000000000001');
    expect(input.productFromSearch).toEqual({ ...raw, source: 'openfood' });
    expect(input.nutrition.nutritionalData).toEqual(
      expect.objectContaining({ calories: 380, protein: 10, carbs: 65, fat: 6 })
    );
    expect(result.ok && result.value.row.foodId).toBe('new-off');
  });

  it('looks up a USDA product by external id', async () => {
    mockedFoodService.getFoodByExternalId.mockResolvedValue(
      food({ id: 'usda-saved', resolvedNutritionBasis: 'per_100g' })
    );
    const picked = {
      id: '171705',
      name: 'Oats',
      source: 'usda',
      calories: 389,
      protein: 17,
      carbs: 66,
      fat: 7,
      _raw: {},
    } as UnifiedFoodResult;

    const result = await ingredientFromPickedFood(ingredient, picked);

    expect(mockedFoodService.getFoodByExternalId).toHaveBeenCalledWith('171705');
    expect(FoodMealTrackingActionService.createFoodFromExternalProduct).not.toHaveBeenCalled();
    expect(result.ok && result.value.row.foodId).toBe('usda-saved');
  });

  it('refuses a product with no nutrition and creates nothing', async () => {
    const picked = {
      id: '999',
      name: 'Mystery',
      source: 'openfood',
      _raw: { code: '999' },
    } as UnifiedFoodResult;

    await expect(ingredientFromPickedFood(ingredient, picked)).resolves.toEqual({
      ok: false,
      reason: 'noNutrition',
    });
    expect(mockedFoodService.getFoodByBarcode).not.toHaveBeenCalled();
    expect(FoodMealTrackingActionService.createFoodFromExternalProduct).not.toHaveBeenCalled();
  });
});
