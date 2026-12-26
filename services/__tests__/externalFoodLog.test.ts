const mockGetSendFoundationFoods = jest.fn();
const mockGetFoundationFoods = jest.fn();
const mockNormalize = jest.fn();
const mockHandleError = jest.fn();

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    getSendFoundationFoodsToLlm: (...args: unknown[]) => mockGetSendFoundationFoods(...args),
  },
}));
jest.mock('@/database/services/FoodService', () => ({
  FoodService: { getFoundationFoods: (...args: unknown[]) => mockGetFoundationFoods(...args) },
}));
jest.mock('@/database/services/NutritionService', () => ({
  NutritionService: {
    normalizeAiMealIngredients: (...args: unknown[]) => mockNormalize(...args),
  },
}));
jest.mock('@/utils/handleError', () => ({
  handleError: (...args: unknown[]) => mockHandleError(...args),
}));

import { FOOD_LOG_MAJOR, FOOD_LOG_SCHEMA_ID } from '@/utils/aiFoodLog/contract';

import { loadFoodLogInstructions, readExternalFoodLog } from '../externalFoodLog';

const rice = { name: 'White rice', grams: 200, calories: 260, protein: 5, carbs: 56, fat: 0.6 };
const text = (foods: unknown[], extra: Record<string, unknown> = {}) =>
  dayText([{ foods, ...extra }]);
const dayText = (meals: unknown[]) =>
  JSON.stringify({ schema: FOOD_LOG_SCHEMA_ID, version: FOOD_LOG_MAJOR, meals });

beforeEach(() => {
  jest.clearAllMocks();
  mockGetSendFoundationFoods.mockResolvedValue(true);
  mockGetFoundationFoods.mockResolvedValue([
    { id: 'food-1', name: 'Banana, raw' },
    { id: 'food-2', name: 'Egg, whole' },
  ]);
});

describe('loadFoodLogInstructions', () => {
  it('lists the foundation foods while the person lets foods be sent to an LLM', async () => {
    const instructions = await loadFoodLogInstructions('en-US');

    expect(mockGetFoundationFoods).toHaveBeenCalledWith(200);
    expect(instructions).toContain('Foods Musclog already knows');
    expect(instructions).toContain('"id":"food-1","name":"Banana, raw"');
  });

  it('sends no list, and does not even read the foods, when the setting is off', async () => {
    mockGetSendFoundationFoods.mockResolvedValue(false);

    const instructions = await loadFoodLogInstructions('en-US');

    expect(mockGetFoundationFoods).not.toHaveBeenCalled();
    expect(instructions).not.toContain('Foods Musclog already knows');
    expect(instructions).not.toContain('foodId');
  });

  it('still hands out working instructions when the foods cannot be read', async () => {
    mockGetFoundationFoods.mockRejectedValue(new Error('db not ready'));

    const instructions = await loadFoodLogInstructions('en-US');

    expect(instructions).toContain('Musclog food tracking assistant');
    expect(instructions).not.toContain('Foods Musclog already knows');
    expect(mockHandleError).toHaveBeenCalledWith(
      expect.any(Error),
      'externalFoodLog.loadFoundationFoods'
    );
  });
});

describe('readExternalFoodLog', () => {
  it('returns the foods untouched, without a lookup, when none names a foundation id', async () => {
    const result = await readExternalFoodLog(text([rice]), 'lunch');

    expect(mockNormalize).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      ok: true,
      skippedFoods: 0,
      unresolvedNames: [],
      meals: [{ ingredients: [{ name: 'White rice', kcal: 260, grams: 200 }] }],
    });
  });

  it('takes the macros of a matched foundation food from Musclog', async () => {
    mockNormalize.mockImplementation(async (ingredients: { kcal: number }[]) =>
      ingredients.map((ingredient) => ({ ...ingredient, kcal: 105, protein: 1.3, carbs: 27 }))
    );

    const result = await readExternalFoodLog(
      text([{ name: 'Banana', grams: 118, foodId: 'food-1' }]),
      'lunch'
    );

    expect(mockNormalize).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({
      ok: true,
      meals: [{ ingredients: [{ name: 'Banana', foodId: 'food-1', kcal: 105, carbs: 27 }] }],
    });
  });

  it('leaves out a food whose id is unknown and that brought no numbers, rather than log 0 kcal', async () => {
    mockNormalize.mockImplementation(async (ingredients: { foodId?: string }[]) =>
      ingredients.map(({ foodId: _gone, ...rest }) => rest)
    );

    const result = await readExternalFoodLog(
      text([{ name: 'Mystery fruit', grams: 100, foodId: 'nope' }, rice]),
      'lunch'
    );

    expect(result).toMatchObject({
      ok: true,
      unresolvedNames: ['Mystery fruit'],
      meals: [{ ingredients: [{ name: 'White rice' }] }],
    });
    expect(result.ok && result.meals[0].ingredients).toHaveLength(1);
  });

  it('keeps a food with numbers of its own when its id is unknown', async () => {
    mockNormalize.mockImplementation(async (ingredients: { foodId?: string }[]) =>
      ingredients.map(({ foodId: _gone, ...rest }) => rest)
    );

    const result = await readExternalFoodLog(text([{ ...rice, foodId: 'nope' }]), 'lunch');

    expect(result).toMatchObject({
      ok: true,
      unresolvedNames: [],
      meals: [{ ingredients: [{ name: 'White rice', kcal: 260 }] }],
    });
  });

  it('reports no foods when nothing can be logged', async () => {
    mockNormalize.mockImplementation(async (ingredients: { foodId?: string }[]) =>
      ingredients.map(({ foodId: _gone, ...rest }) => rest)
    );

    expect(
      await readExternalFoodLog(text([{ name: 'Mystery', grams: 100, foodId: 'nope' }]), 'lunch')
    ).toEqual({
      ok: false,
      error: 'noFoods',
    });
  });

  it('returns each meal of a day, dropping one with nothing to log', async () => {
    mockNormalize.mockImplementation(async (ingredients: { foodId?: string }[]) =>
      ingredients.map(({ foodId: _gone, ...rest }) => rest)
    );

    const result = await readExternalFoodLog(
      dayText([
        { mealType: 'breakfast', time: '8:15', foods: [rice] },
        { mealType: 'lunch', foods: [{ name: 'Mystery', grams: 100, foodId: 'nope' }] },
        { mealType: 'dinner', mealName: 'Plate', foods: [rice] },
      ]),
      'lunch'
    );

    expect(mockNormalize).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({
      ok: true,
      unresolvedNames: ['Mystery'],
      meals: [
        { mealType: 'breakfast', time: '08:15' },
        { mealType: 'dinner', mealName: 'Plate' },
      ],
    });
    expect(result.ok && result.meals).toHaveLength(2);
  });

  it('gives a lone meal with no stated type or time the meal type it was opened with', async () => {
    const mealTypes = async (meals: unknown[]) => {
      const result = await readExternalFoodLog(dayText(meals), 'dinner');

      return result.ok ? result.meals.map(({ key, mealType }) => [key, mealType]) : [];
    };

    expect(await mealTypes([{ foods: [rice] }])).toEqual([['0', 'dinner']]);
    expect(await mealTypes([{ time: '07:45', foods: [rice] }])).toEqual([['0', 'breakfast']]);
    expect(
      await mealTypes([
        { time: '07:45', foods: [rice] },
        { mealType: 'snack', foods: [rice] },
        { foods: [rice] },
      ])
    ).toEqual([
      ['0', 'breakfast'],
      ['1', 'snack'],
      ['2', 'other'],
    ]);
  });

  it('keeps a single unlinked food name instead of overwriting it with mealName', async () => {
    const result = await readExternalFoodLog(text([rice], { mealName: 'Sushi rice' }), 'lunch');

    expect(result).toMatchObject({
      meals: [{ mealName: 'Sushi rice', ingredients: [{ name: 'White rice' }] }],
    });
  });

  it('passes a parse error straight through', async () => {
    expect(await readExternalFoodLog('not a file', 'lunch')).toEqual({
      ok: false,
      error: 'notJson',
    });
  });

  it('lets a failed lookup reject so the foods are never logged at 0 kcal', async () => {
    mockNormalize.mockRejectedValue(new Error('lookup failed'));

    await expect(
      readExternalFoodLog(text([{ name: 'Banana', grams: 118, foodId: 'food-1' }]), 'lunch')
    ).rejects.toThrow('lookup failed');
  });
});
