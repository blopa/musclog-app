import { fetchOFFProductByBarcode, fetchUSDAProductById } from '@/hooks/useFoodProductDetails';
import { resolveMealPlanIngredients } from '@/services/mealPlanIngredientResolution';
import type { MealPlanIngredient, MealPlanV1 } from '@/utils/mealPlanExchange';

jest.mock('@/hooks/useFoodProductDetails', () => ({
  fetchOFFProductByBarcode: jest.fn(),
  fetchUSDAProductById: jest.fn(),
}));

const supplied = { calories: 88, protein: 2, carbs: 20, fat: 1, fiber: 2 };
const provider = { calories: 95, protein: 3, carbs: 20, fat: 1, fiber: 2 };
const off = {
  name: 'Corn',
  grams: 140,
  source: 'off',
  externalId: '0123456789012',
  nutritionPer100g: supplied,
} satisfies MealPlanIngredient;
const usda = {
  name: 'Rice',
  grams: 150,
  source: 'usda',
  externalId: '12345',
  nutritionPer100g: supplied,
} satisfies MealPlanIngredient;
const ai = {
  name: 'Sauce',
  grams: 5,
  source: 'ai',
  externalId: null,
  nutritionPer100g: supplied,
} satisfies MealPlanIngredient;
const plan = (...ingredients: MealPlanIngredient[]): MealPlanV1 => ({
  schema: 'musclog-meal-plan',
  version: 1,
  name: 'Weekday lunches',
  recipes: [{ id: 'bowl', name: 'Bowl', servings: 2, ingredients }],
  meals: [{ day: 2, mealType: 'lunch', recipeId: 'bowl', servings: 1 }],
});

describe('meal plan ingredient resolution', () => {
  afterEach(() => {
    jest.resetAllMocks();
    jest.useRealTimers();
  });

  test('verifies unique external IDs, keeps ingredient identity and labels unverified values', async () => {
    const payload = plan(off, usda, ai, { ...off, grams: 20 });
    const lookup = jest.fn(async (_: string, id: string) => {
      if (id === usda.externalId) {
        throw new Error('offline');
      }
      return { name: 'Canned sweet corn', nutritionPer100g: provider };
    });
    const resolved = await resolveMealPlanIngredients(payload, { lookup });
    expect(lookup).toHaveBeenCalledTimes(2);
    expect(lookup).toHaveBeenCalledWith('off', off.externalId, expect.any(AbortSignal));
    expect(resolved.recipes[0].ingredients).toEqual([
      {
        ...off,
        nutritionStatus: 'provider',
        providerName: 'Canned sweet corn',
        nutritionPer100g: provider,
      },
      { ...usda, nutritionStatus: 'provided-fallback' },
      { ...ai, nutritionStatus: 'ai-estimate' },
      {
        ...off,
        grams: 20,
        nutritionStatus: 'provider',
        providerName: 'Canned sweet corn',
        nutritionPer100g: provider,
      },
    ]);
    expect(payload.recipes[0].ingredients[0]).toEqual(off);
  });

  test('reports every finished lookup, failures included, out of the unique foods to check', async () => {
    const onProgress = jest.fn();
    const lookup = jest.fn(async (_: string, id: string) => {
      if (id === usda.externalId) {
        throw new Error('offline');
      }
      return { nutritionPer100g: provider };
    });
    await resolveMealPlanIngredients(plan(off, usda, ai, { ...off, grams: 20 }), {
      lookup,
      onProgress,
    });
    expect(onProgress.mock.calls.map(([progress]) => progress)).toEqual([
      { checked: 0, total: 2 },
      { checked: 1, total: 2 },
      { checked: 2, total: 2 },
    ]);
  });

  test('reports nothing to check when no ingredient has an external id', async () => {
    const onProgress = jest.fn();
    await resolveMealPlanIngredients(plan(ai), { lookup: jest.fn(), onProgress });
    expect(onProgress).toHaveBeenCalledTimes(1);
    expect(onProgress).toHaveBeenCalledWith({ checked: 0, total: 0 });
  });

  test('stops reporting once the review is cancelled', async () => {
    const controller = new AbortController();
    const onProgress = jest.fn();
    const lookup = jest.fn(async () => {
      controller.abort();
      return { nutritionPer100g: provider };
    });
    await expect(
      resolveMealPlanIngredients(plan(off), { lookup, onProgress, signal: controller.signal })
    ).rejects.toMatchObject({ name: 'AbortError' });
    expect(onProgress).toHaveBeenCalledTimes(1);
  });

  test('does not make requests to providers disabled by user settings', async () => {
    const lookup = jest.fn();
    const resolved = await resolveMealPlanIngredients(plan(off, usda), {
      lookup,
      foodSearchSource: 'none',
    });
    expect(lookup).not.toHaveBeenCalled();
    expect(resolved.recipes[0].ingredients.map((f) => f.nutritionStatus)).toEqual([
      'provided-fallback',
      'provided-fallback',
    ]);
  });

  test('uses the existing exact FDC endpoint and validates per-mass nutrients', async () => {
    const old = process.env.EXPO_PUBLIC_USDA_API_KEY;
    process.env.EXPO_PUBLIC_USDA_API_KEY = 'test-key';
    try {
      jest.mocked(fetchUSDAProductById).mockResolvedValue({
        fdcId: 12345,
        description: 'Rice, cooked',
        foodNutrients: [
          ['1008', 125],
          ['1003', 3],
          ['1005', 27],
          ['1004', 0.3],
          ['1079', 1],
        ].map(([number, amount]) => ({ nutrient: { number }, amount })),
      } as Awaited<ReturnType<typeof fetchUSDAProductById>>);
      const resolved = await resolveMealPlanIngredients(plan(usda));
      expect(fetchUSDAProductById).toHaveBeenCalledWith('12345', expect.any(AbortSignal));
      expect(resolved.recipes[0].ingredients[0]).toMatchObject({
        nutritionStatus: 'provider',
        nutritionPer100g: { calories: 125, protein: 3, carbs: 27, fat: 0.3, fiber: 1 },
      });
    } finally {
      if (old === undefined) {
        delete process.env.EXPO_PUBLIC_USDA_API_KEY;
      } else {
        process.env.EXPO_PUBLIC_USDA_API_KEY = old;
      }
    }
  });

  test('OFF verifies normalized barcodes and does not treat serving or volume figures as mass', async () => {
    const product = (raw: object) =>
      ({ status: 'success', product: raw }) as Awaited<ReturnType<typeof fetchOFFProductByBarcode>>;
    const code = '123456789012';
    jest.mocked(fetchOFFProductByBarcode).mockResolvedValueOnce(
      product({
        code,
        product_name: 'Corn kernels',
        nutriments: {
          'energy-kcal_100g': 90,
          proteins_100g: 3,
          carbohydrates_100g: 15,
          'carbohydrates-total_100g': 17,
          fat_100g: 1,
          fiber_100g: 2,
        },
      })
    );
    jest
      .mocked(fetchOFFProductByBarcode)
      .mockResolvedValueOnce(
        product({ code, serving_size: '250 ml', nutriments: { 'energy-kcal_100g': 50 } })
      );
    jest
      .mocked(fetchOFFProductByBarcode)
      .mockResolvedValueOnce(product({ code, nutriments: { 'energy-kcal_serving': 90 } }));
    const first = await resolveMealPlanIngredients(plan(off));
    expect(fetchOFFProductByBarcode).toHaveBeenCalledWith(off.externalId, expect.any(AbortSignal));
    expect(first.recipes[0].ingredients[0]).toMatchObject({
      nutritionStatus: 'provider',
      providerName: 'Corn kernels',
      nutritionPer100g: { calories: 90, protein: 3, carbs: 17, fat: 1, fiber: 2 },
    });
    for (let attempt = 0; attempt < 2; attempt++) {
      const fallback = await resolveMealPlanIngredients(plan(off));
      expect(fallback.recipes[0].ingredients[0]).toEqual({
        ...off,
        nutritionStatus: 'provided-fallback',
      });
    }
  });

  test('timed out lookups use fallback, but cancelled reviews reject', async () => {
    jest.useFakeTimers();
    const lookup = jest.fn(() => new Promise<never>(() => {}));
    const pending = resolveMealPlanIngredients(plan(off), { lookup });
    await jest.advanceTimersByTimeAsync(12_000);
    const result = await pending;
    expect(result.recipes[0].ingredients[0]).toEqual({
      ...off,
      nutritionStatus: 'provided-fallback',
    });
    const controller = new AbortController();
    const cancelled = resolveMealPlanIngredients(plan(off), { lookup, signal: controller.signal });
    controller.abort();
    await expect(cancelled).rejects.toMatchObject({ name: 'AbortError' });
  });
});
