import { SettingsService } from '@/database/services/SettingsService';

import { type CoachAIConfig } from '../coachAI';
import { trackMeal } from '../coachMealEstimate';
import { countMealProblems } from '../coachMealSteps';
import { findFoodInTable } from '../foodTable/cnfFoodTable';

const mockSendOnDeviceStructured = jest.fn();
const mockCreate = jest.fn();
const mockSearchFoods = jest.fn();
const mockFindRemembered = jest.fn();

jest.mock('@/database/services/FoodAliasService', () => ({
  FoodAliasService: { findFoodIds: (...args: unknown[]) => mockFindRemembered(...args) },
}));

jest.mock('openai', () => {
  const OpenAIMock = jest.fn().mockImplementation(() => ({
    chat: { completions: { create: (...args: unknown[]) => mockCreate(...args) } },
  }));
  class APIConnectionError extends Error {}

  return Object.assign(OpenAIMock, { __esModule: true, default: OpenAIMock, APIConnectionError });
});

jest.mock('../onDeviceAi', () => ({
  sendOnDeviceMessage: jest.fn(),
  sendOnDeviceStructured: (...args: unknown[]) => mockSendOnDeviceStructured(...args),
}));
jest.mock('../gemini', () => ({ configureBasicGenAI: jest.fn() }));
jest.mock('../handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/database/services/DebugDumpService', () => ({
  DebugDumpService: { logJsonEvent: jest.fn() },
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    get: jest.fn(async (setting: { type: string }) =>
      setting.type === 'nutrition_display' ? '11101' : undefined
    ),
  },
}));
jest.mock('@/database/services/FoodService', () => ({
  FoodService: {
    searchFoodsByTerms: async (terms: string[]) =>
      (await Promise.all(terms.map((term) => mockSearchFoods(term)))).flat(),
  },
}));

const OWN_PER_100G: Record<string, { kcal: number; protein: number; carbs: number; fat: number }> =
  {
    'own-banana': { kcal: 95, protein: 1.5, carbs: 24, fat: 0.5 },
    'own-chicken': { kcal: 165, protein: 31, carbs: 0, fat: 3.6 },
  };

jest.mock('@/database/services/NutritionService', () => ({
  NutritionService: {
    normalizeAiMealIngredients: jest.fn(async (ingredients: { foodId?: string; grams: number }[]) =>
      ingredients.map((ingredient) => {
        const per100 = ingredient.foodId ? OWN_PER_100G[ingredient.foodId] : undefined;
        if (!per100) {
          const { foodId: _, ...rest } = ingredient;

          return rest;
        }

        const scale = ingredient.grams / 100;

        return {
          ...ingredient,
          kcal: per100.kcal * scale,
          protein: per100.protein * scale,
          carbs: per100.carbs * scale,
          fat: per100.fat * scale,
          fiber: 0,
        };
      })
    ),
  },
}));

const useThinkingLevel = (level: 'off' | 'medium' | 'high') =>
  (SettingsService.get as jest.Mock).mockImplementation(async (setting: { type: string }) =>
    setting.type === 'nutrition_display'
      ? '11101'
      : setting.type === 'send_foundation_foods_to_llm'
        ? false
        : level
  );

const useFoods = (foods: { id: string; name: string }[]) =>
  mockSearchFoods.mockImplementation(async (term: string) =>
    foods
      .filter((food) => food.name.toLowerCase().includes(term.toLowerCase()))
      .map((food) => ({ ...OWN_PER_100G[food.id], fiber: 0, ...food }))
  );

const remember = (pairs: Record<string, string>) =>
  mockFindRemembered.mockResolvedValue(new Map(Object.entries(pairs)));

const ON_DEVICE = { provider: 'on-device' } as unknown as CoachAIConfig;
const CLOUD = { provider: 'openai', model: 'gpt', apiKey: 'k' } as CoachAIConfig;
const LOCAL_SERVER = {
  provider: 'local',
  model: 'llama',
  apiKey: 'k',
  baseUrl: 'http://localhost:1234/v1',
} as CoachAIConfig;

type Item = {
  name: string;
  grams: number;
  englishName?: string;
  kcal?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  fiber?: number;
};

const response = (ingredients: Item[]) => ({
  meals: [{ mealType: 'lunch', mealName: 'Lunch', ingredients }],
});

const wrong = (name: string, grams: number): Item => ({
  name,
  grams,
  kcal: 500,
  protein: 30,
  carbs: 50,
  fat: 20,
  fiber: 0,
});

const sauceLabel = { name: 'Mystery sauce', kcal: 200, protein: 1, carbs: 40, fat: 1 };

const rowsOf = async (result: ReturnType<typeof trackMeal>) =>
  (await result)?.meals[0].ingredients ?? [];

const tableRow = (lookupName: string, grams: number, name = lookupName) => {
  const food = findFoodInTable(lookupName)!;
  const portion = (per100g: number) => (per100g * grams) / 100;

  return {
    name,
    grams,
    kcal: expect.closeTo(portion(food.per100g.kcal), 1),
    protein: expect.closeTo(portion(food.per100g.protein), 1),
    carbs: expect.closeTo(portion(food.per100g.carbs - food.per100g.fiber), 1),
    fat: expect.closeTo(portion(food.per100g.fat), 1),
    fiber: expect.closeTo(portion(food.per100g.fiber), 1),
    microsPer100g: food.microsPer100g,
    tableFoodCode: food.code,
  };
};

const expectNoTableData = (row: object) => {
  expect(row).not.toHaveProperty('tableFoodCode');
  expect(row).not.toHaveProperty('microsPer100g');
};

beforeEach(() => {
  mockSendOnDeviceStructured.mockReset();
  mockCreate.mockReset();
  mockSearchFoods.mockReset();
  mockSearchFoods.mockResolvedValue([]);
  remember({});
});

describe('on-device meal with the food table: verified path', () => {
  beforeEach(() => useThinkingLevel('medium'));

  it('takes calories, macros, fiber, vitamins and minerals from the table with no estimate', async () => {
    mockSendOnDeviceStructured.mockResolvedValueOnce(response([{ name: 'Banana', grams: 120 }]));

    const rows = await rowsOf(trackMeal(ON_DEVICE, 'banana'));

    expect(mockSendOnDeviceStructured).toHaveBeenCalledTimes(1);
    expect(rows).toEqual([tableRow('Banana', 120)]);
    expect(rows[0].foodId).toBeUndefined();
    expect(rows[0].carbs + rows[0].fiber!).toBeCloseTo(
      findFoodInTable('Banana')!.per100g.carbs * 1.2,
      1
    );
  });

  it('prefers the food the person has', async () => {
    useFoods([{ id: 'own-banana', name: 'Banana' }]);
    mockSendOnDeviceStructured.mockResolvedValueOnce(response([{ name: 'Banana', grams: 120 }]));

    const rows = await rowsOf(trackMeal(ON_DEVICE, 'banana'));

    expect(mockSendOnDeviceStructured).toHaveBeenCalledTimes(1);
    expect(rows).toEqual([expect.objectContaining({ foodId: 'own-banana', kcal: 114 })]);
    expectNoTableData(rows[0]);
  });

  it('prefers a remembered pick', async () => {
    remember({ banana: 'own-chicken' });
    mockSendOnDeviceStructured.mockResolvedValueOnce(response([{ name: 'Banana', grams: 100 }]));

    const rows = await rowsOf(trackMeal(ON_DEVICE, 'banana'));

    expect(mockSendOnDeviceStructured).toHaveBeenCalledTimes(1);
    expect(rows).toEqual([expect.objectContaining({ foodId: 'own-chicken', kcal: 165 })]);
    expectNoTableData(rows[0]);
  });

  it('asks the AI only about the food that neither the person nor the table has', async () => {
    useFoods([{ id: 'own-chicken', name: 'Chicken breast' }]);
    mockSendOnDeviceStructured
      .mockResolvedValueOnce(
        response([
          { name: 'Chicken breast', grams: 150 },
          { name: 'Banana', grams: 120 },
          { name: 'Mystery sauce', grams: 20 },
        ])
      )
      .mockResolvedValue({ foods: [sauceLabel] });
    const progress: unknown[] = [];

    const rows = await rowsOf(
      trackMeal(ON_DEVICE, 'lunch', undefined, (step) => progress.push(step))
    );

    const estimatePrompts = mockSendOnDeviceStructured.mock.calls.slice(1).map((call) => call[1]);
    expect(estimatePrompts.length).toBeGreaterThan(0);
    for (const prompt of estimatePrompts) {
      expect(prompt).toContain('Mystery sauce');
      expect(prompt).not.toContain('Banana');
      expect(prompt).not.toContain('Chicken breast');
    }
    expect(progress).toContainEqual({ step: 'estimating', count: 1, matched: 1 });
    expect(rows).toHaveLength(3);
    expect(rows.find((row) => row.name === 'Banana')).toEqual(tableRow('Banana', 120));
    const sauce = rows.find((row) => row.name === 'Mystery sauce')!;
    expect(sauce.kcal).toBeCloseTo(40, 0);
    expectNoTableData(sauce);
  });

  it('still answers from the table when the lookup of own foods fails', async () => {
    mockSearchFoods.mockRejectedValue(new Error('database is closed'));
    mockSendOnDeviceStructured.mockResolvedValueOnce(response([{ name: 'Banana', grams: 120 }]));

    const rows = await rowsOf(trackMeal(ON_DEVICE, 'banana'));

    expect(mockSendOnDeviceStructured).toHaveBeenCalledTimes(1);
    expect(rows).toEqual([tableRow('Banana', 120)]);
  });

  it('looks a food up by its English name and keeps the displayed one', async () => {
    mockSendOnDeviceStructured.mockResolvedValueOnce(
      response([{ name: 'Plátano', englishName: 'Banana', grams: 120 }])
    );

    const rows = await rowsOf(trackMeal(ON_DEVICE, 'plátano'));

    expect(mockSendOnDeviceStructured).toHaveBeenCalledTimes(1);
    expect(rows).toEqual([tableRow('Banana', 120, 'Plátano')]);
  });
});

describe('on-device meal with the food table: one-request path', () => {
  beforeEach(() => useThinkingLevel('off'));

  it('replaces the model numbers with the table numbers in one request', async () => {
    mockSendOnDeviceStructured.mockResolvedValueOnce(response([wrong('Banana', 120)]));

    const rows = await rowsOf(trackMeal(ON_DEVICE, 'banana'));

    expect(mockSendOnDeviceStructured).toHaveBeenCalledTimes(1);
    expect(rows).toEqual([tableRow('Banana', 120)]);
  });

  it('prefers the food the person has', async () => {
    useFoods([{ id: 'own-banana', name: 'Banana' }]);
    mockSendOnDeviceStructured.mockResolvedValueOnce(response([wrong('Banana', 120)]));

    const rows = await rowsOf(trackMeal(ON_DEVICE, 'banana'));

    expect(mockSendOnDeviceStructured).toHaveBeenCalledTimes(1);
    expect(rows).toEqual([expect.objectContaining({ foodId: 'own-banana', kcal: 114 })]);
    expectNoTableData(rows[0]);
  });

  it('keeps the AI macros of an unknown food, with no vitamins', async () => {
    const sauce = { ...sauceLabel, grams: 100, carbs: 45, fiber: 0, kcal: 195 };
    mockSendOnDeviceStructured.mockResolvedValueOnce(response([sauce]));

    const rows = await rowsOf(trackMeal(ON_DEVICE, 'sauce'));

    expect(mockSendOnDeviceStructured).toHaveBeenCalledTimes(1);
    expect(rows).toEqual([sauce]);
    expectNoTableData(rows[0]);
  });

  it.each(['Water', 'Gin'])('never sends the table row of %s for a recheck', async (name) => {
    mockSendOnDeviceStructured.mockResolvedValueOnce(response([wrong(name, 100)]));
    const progress: unknown[] = [];

    const rows = await rowsOf(trackMeal(ON_DEVICE, name, undefined, (step) => progress.push(step)));

    expect(mockSendOnDeviceStructured).toHaveBeenCalledTimes(1);
    expect(progress).not.toContainEqual(expect.objectContaining({ step: 'rechecking' }));
    expect(rows).toEqual([tableRow(name, 100)]);
  });

  it('looks a food up by its English name and keeps the displayed one', async () => {
    mockSendOnDeviceStructured.mockResolvedValueOnce(
      response([{ ...wrong('Plátano', 120), englishName: 'Banana' }])
    );

    const rows = await rowsOf(trackMeal(ON_DEVICE, 'plátano'));

    expect(rows).toEqual([expect.objectContaining(tableRow('Banana', 120, 'Plátano'))]);
  });
});

describe('on-device meal with the food table: review', () => {
  beforeEach(() => useThinkingLevel('high'));

  it('takes an ingredient the review adds from the table, with no estimate', async () => {
    mockSendOnDeviceStructured.mockImplementation(async (_config, prompt: string) =>
      prompt.includes('reviewing a meal estimate')
        ? { missingIngredients: [{ name: 'Olive oil', grams: 10 }], corrections: [] }
        : response([{ name: 'Banana', grams: 120 }])
    );

    const rows = await rowsOf(trackMeal(ON_DEVICE, 'banana'));

    const prompts = mockSendOnDeviceStructured.mock.calls.map((call) => call[1] as string);
    expect(prompts.filter((prompt) => prompt.includes('Nutrition facts labels'))).toEqual([]);
    expect(rows.find((row) => row.name === 'Olive oil')).toEqual(tableRow('Olive oil', 10));
  });
});

describe('providers without the food table', () => {
  const reply = (value: unknown) => ({
    choices: [{ message: { content: JSON.stringify(value) } }],
  });

  it.each([
    ['a cloud provider', CLOUD],
    ['a custom local server', LOCAL_SERVER],
  ])('keeps the AI macros of %s', async (_, config) => {
    useThinkingLevel('off');
    mockCreate.mockResolvedValue(reply(response([wrong('Banana', 120)])));

    const rows = await rowsOf(trackMeal(config, 'banana'));

    expect(rows).toEqual([expect.objectContaining({ name: 'Banana', kcal: 500, protein: 30 })]);
    expectNoTableData(rows[0]);
  });

  it.each([
    ['a cloud provider', CLOUD],
    ['a custom local server', LOCAL_SERVER],
  ])('still asks %s for an estimate', async (_, config) => {
    useThinkingLevel('medium');
    mockCreate
      .mockResolvedValueOnce(reply(response([{ name: 'Banana', grams: 120 }])))
      .mockResolvedValue(
        reply({
          ingredients: [
            { name: 'Banana', grams: 120, kcal: 110, protein: 1, carbs: 25, fat: 0, fiber: 2 },
          ],
        })
      );

    const rows = await rowsOf(trackMeal(config, 'banana'));

    expect(mockCreate).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(mockCreate.mock.calls[1][0])).toContain(
      'Estimate macros for the missing ingredients'
    );
    expect(rows).toEqual([expect.objectContaining({ name: 'Banana', kcal: 110 })]);
    expectNoTableData(rows[0]);
  });
});

describe('countMealProblems', () => {
  it('does not count a table row whose macros look implausible', () => {
    const gin = { name: 'Gin', grams: 100, kcal: 231, protein: 0, carbs: 0, fat: 0 };
    const count = (ingredient: typeof gin & { tableFoodCode?: number }) =>
      countMealProblems({ meals: [{ mealType: 'lunch', ingredients: [ingredient] }] });

    expect(count(gin)).toBeGreaterThan(0);
    expect(count({ ...gin, tableFoodCode: findFoodInTable('Gin')!.code })).toBe(0);
  });
});
