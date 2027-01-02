import { SettingsService } from '@/database/services/SettingsService';

import { type CoachAIConfig } from '../coachAI';
import { trackMeal } from '../coachMealEstimate';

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
jest.mock('../foodTable/foodTableRow', () => ({ foodTableRow: () => null }));
jest.mock('../handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/database/services/DebugDumpService', () => ({
  DebugDumpService: { logJsonEvent: jest.fn() },
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    get: jest.fn(async (setting: { type: string }) =>
      setting.type === 'send_foundation_foods_to_llm' ? true : 'medium'
    ),
  },
}));
jest.mock('@/database/services/FoodService', () => ({
  FoodService: {
    searchFoods: (...args: unknown[]) => mockSearchFoods(...args),
    searchFoodsByTerms: async (terms: string[], options: { includeDescription?: boolean }) =>
      (
        await Promise.all(
          terms.map((term) =>
            mockSearchFoods(term, { includeDescription: options.includeDescription })
          )
        )
      ).flat(),
  },
}));

const PER_100G: Record<string, { kcal: number; protein: number; carbs: number; fat: number }> = {
  'own-chicken': { kcal: 165, protein: 31, carbs: 0, fat: 3.6 },
  'own-olive': { kcal: 884, protein: 0, carbs: 0, fat: 100 },
  'own-rice': { kcal: 130, protein: 2.7, carbs: 28, fat: 0.3 },
  'picked-rice': { kcal: 200, protein: 4, carbs: 44, fat: 1 },
};

const remember = (pairs: Record<string, string>) =>
  mockFindRemembered.mockImplementation(async () => new Map(Object.entries(pairs)));

beforeEach(() => remember({}));

jest.mock('@/database/services/NutritionService', () => ({
  NutritionService: {
    normalizeAiMealIngredients: jest.fn(async (ingredients: { foodId?: string; grams: number }[]) =>
      ingredients.map((ingredient) => {
        if (!ingredient.foodId) {
          return ingredient;
        }

        const per100 = PER_100G[ingredient.foodId];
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

type StoredFood = {
  id: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  nutritionBasis?: 'per_100g' | 'per_serving';
};

const stored = (id: string, name: string, extra: Partial<StoredFood> = {}): StoredFood => ({
  id,
  name,
  calories: PER_100G[id]?.kcal ?? 100,
  protein: PER_100G[id]?.protein ?? 1,
  carbs: PER_100G[id]?.carbs ?? 1,
  fat: PER_100G[id]?.fat ?? 1,
  fiber: 0,
  ...extra,
});

function useFoods(foods: StoredFood[]) {
  mockSearchFoods.mockImplementation(async (term: string) =>
    foods.filter((food) => food.name.toLowerCase().includes(term.toLowerCase()))
  );
}

const ON_DEVICE = { provider: 'on-device' } as unknown as CoachAIConfig;

const recipe = (items: { name: string; grams: number; foodId?: string }[]) => ({
  meals: [{ mealType: 'lunch', mealName: 'Lunch', ingredients: items }],
});

describe('trackMeal: unmatched ingredients are matched to the person’s foods by name', () => {
  beforeEach(() => {
    mockSendOnDeviceStructured.mockReset();
    mockCreate.mockReset();
    mockSearchFoods.mockReset();
    (SettingsService.get as jest.Mock).mockImplementation(async (setting: { type: string }) =>
      setting.type === 'nutrition_display' ? '11101' : 'medium'
    );
  });

  it('gives a name match its own food and numbers and does not send it to the estimate request', async () => {
    useFoods([stored('own-chicken', 'Chicken breast')]);
    mockSendOnDeviceStructured
      .mockResolvedValueOnce(
        recipe([
          { name: 'Chicken breast', grams: 150 },
          { name: 'Mystery sauce', grams: 20 },
        ])
      )
      .mockResolvedValueOnce({
        foods: [{ name: 'Mystery sauce', kcal: 200, protein: 1, carbs: 40, fat: 1 }],
      });
    const progress: unknown[] = [];

    const result = await trackMeal(ON_DEVICE, 'chicken with sauce', undefined, (step) =>
      progress.push(step)
    );

    expect(mockSendOnDeviceStructured).toHaveBeenCalledTimes(2);
    const estimatePrompt = mockSendOnDeviceStructured.mock.calls[1][1] as string;
    expect(estimatePrompt).toContain('Mystery sauce');
    expect(estimatePrompt).not.toContain('Chicken breast');

    const ingredients = result?.meals[0].ingredients ?? [];
    expect(ingredients.find((item) => item.name === 'Chicken breast')).toMatchObject({
      foodId: 'own-chicken',
      grams: 150,
      kcal: 247.5,
      protein: 46.5,
    });
    expect(ingredients.find((item) => item.name === 'Mystery sauce')?.foodId).toBeUndefined();
    expect(progress).toContainEqual({ step: 'estimating', count: 1, matched: 1 });
  });

  it('makes no estimate request at all when every ingredient is matched', async () => {
    useFoods([stored('own-chicken', 'Chicken breast'), stored('own-rice', 'Rice, white')]);
    mockSendOnDeviceStructured.mockResolvedValueOnce(
      recipe([
        { name: 'chicken breast', grams: 100 },
        { name: 'Rice', grams: 200 },
      ])
    );

    const result = await trackMeal(ON_DEVICE, 'chicken and rice');

    expect(mockSendOnDeviceStructured).toHaveBeenCalledTimes(1);
    expect(result?.meals[0].ingredients).toEqual([
      expect.objectContaining({ name: 'chicken breast', foodId: 'own-chicken', kcal: 165 }),
      expect.objectContaining({ name: 'Rice', foodId: 'own-rice', kcal: 260 }),
    ]);
  });

  it('counts a model-claimed id and a name match together in the progress step', async () => {
    useFoods([stored('own-chicken', 'Chicken breast')]);
    mockSendOnDeviceStructured
      .mockResolvedValueOnce(
        recipe([
          { name: 'Rice', grams: 100, foodId: 'own-rice' },
          { name: 'Chicken breast', grams: 100 },
          { name: 'Mystery sauce', grams: 20 },
        ])
      )
      .mockResolvedValueOnce({
        foods: [{ name: 'Mystery sauce', kcal: 200, protein: 1, carbs: 40, fat: 1 }],
      });
    const progress: unknown[] = [];

    await trackMeal(ON_DEVICE, 'lunch', undefined, (step) => progress.push(step));

    expect(progress).toContainEqual({ step: 'estimating', count: 1, matched: 2 });
  });

  it('leaves an ambiguous name unmatched and estimates it', async () => {
    useFoods([stored('a', 'Chicken breast fillet'), stored('b', 'Chicken breast strips')]);
    mockSendOnDeviceStructured
      .mockResolvedValueOnce(recipe([{ name: 'Chicken breast', grams: 100 }]))
      .mockResolvedValueOnce({
        foods: [{ name: 'Chicken breast', kcal: 165, protein: 31, carbs: 0, fat: 3.6 }],
      });

    const result = await trackMeal(ON_DEVICE, 'chicken');

    expect(mockSendOnDeviceStructured).toHaveBeenCalledTimes(2);
    const chicken = result?.meals[0].ingredients[0];
    expect(chicken?.foodId).toBeUndefined();
    expect(chicken?.kcal).toBe(165);
  });

  it('never matches a food whose numbers are per serving (they cannot be scaled by grams)', async () => {
    useFoods([stored('own-chicken', 'Chicken breast', { nutritionBasis: 'per_serving' })]);
    mockSendOnDeviceStructured
      .mockResolvedValueOnce(recipe([{ name: 'Chicken breast', grams: 100 }]))
      .mockResolvedValueOnce({
        foods: [{ name: 'Chicken breast', kcal: 165, protein: 31, carbs: 0, fat: 3.6 }],
      });

    const result = await trackMeal(ON_DEVICE, 'chicken');

    expect(mockSendOnDeviceStructured).toHaveBeenCalledTimes(2);
    expect(result?.meals[0].ingredients[0].foodId).toBeUndefined();
  });

  it('carries on with the estimate when the food lookup fails', async () => {
    mockSearchFoods.mockRejectedValue(new Error('database is closed'));
    mockSendOnDeviceStructured
      .mockResolvedValueOnce(recipe([{ name: 'Chicken breast', grams: 100 }]))
      .mockResolvedValueOnce({
        foods: [{ name: 'Chicken breast', kcal: 165, protein: 31, carbs: 0, fat: 3.6 }],
      });

    const result = await trackMeal(ON_DEVICE, 'chicken');

    expect(mockSendOnDeviceStructured).toHaveBeenCalledTimes(2);
    expect(result?.meals[0].ingredients[0]).toMatchObject({ name: 'Chicken breast', kcal: 165 });
  });

  it('matches nothing for a name with no letters it can search (Cyrillic): it is estimated', async () => {
    useFoods([stored('own-chicken', 'Chicken breast')]);
    mockSendOnDeviceStructured
      .mockResolvedValueOnce(recipe([{ name: 'Куриная грудка', grams: 100 }]))
      .mockResolvedValueOnce({
        foods: [{ name: 'Куриная грудка', kcal: 165, protein: 31, carbs: 0, fat: 3.6 }],
      });

    const result = await trackMeal(ON_DEVICE, 'курица');

    expect(mockSearchFoods).not.toHaveBeenCalled();
    expect(mockSendOnDeviceStructured).toHaveBeenCalledTimes(2);
    expect(result?.meals[0].ingredients[0].foodId).toBeUndefined();
  });

  it('works for a cloud provider too (a custom local server)', async () => {
    useFoods([stored('own-chicken', 'Chicken breast')]);
    const reply = (value: unknown) => ({
      choices: [{ message: { content: JSON.stringify(value) } }],
    });
    mockCreate.mockImplementation(async (payload: { messages: { content: string }[] }) => {
      const system = payload.messages[0].content;
      if (system.includes('Identify ALL meals')) {
        return reply(
          recipe([
            { name: 'Chicken breast', grams: 150 },
            { name: 'Mystery sauce', grams: 20 },
          ])
        );
      }

      return reply({
        ingredients: [
          {
            name: 'Mystery sauce',
            grams: 20,
            kcal: 40,
            protein: 0.2,
            carbs: 8,
            fat: 0.2,
            fiber: 0,
          },
        ],
      });
    });
    const local = {
      provider: 'local',
      model: 'llama',
      apiKey: 'k',
      baseUrl: 'http://localhost:1234/v1',
    } as CoachAIConfig;

    const result = await trackMeal(local, 'chicken with sauce');

    expect(mockCreate).toHaveBeenCalledTimes(2);
    const estimateRequest = JSON.stringify(mockCreate.mock.calls[1][0]);
    expect(estimateRequest).toContain('Mystery sauce');
    expect(estimateRequest).toContain('Estimate macros for the missing ingredients');
    expect(estimateRequest).not.toContain('"name":"Chicken breast","grams":150,"kcal":0');
    expect(
      result?.meals[0].ingredients.find((item) => item.name === 'Chicken breast')
    ).toMatchObject({ foodId: 'own-chicken', kcal: 247.5 });
  });
});

describe('trackMeal: an ingredient a review adds is matched by name too', () => {
  const label = (name: string, kcal: number, protein: number, carbs: number, fat: number) => ({
    name,
    kcal,
    protein,
    carbs,
    fat,
  });

  function script(options: { review: unknown }) {
    const calls = { label: [] as string[], review: 0 };
    mockSendOnDeviceStructured.mockImplementation(async (_config, prompt: string) => {
      if (prompt.includes('reviewing a meal estimate')) {
        calls.review++;
        return options.review;
      }

      if (prompt.includes('Nutrition facts labels')) {
        calls.label.push(prompt);
        const foods = [];
        if (prompt.includes('Chicken breast')) {
          foods.push(label('Chicken breast', 165, 31, 0, 3.6));
        }

        if (prompt.includes('Mystery sauce')) {
          foods.push(label('Mystery sauce', 200, 1, 40, 1));
        }

        return { foods };
      }

      return recipe([{ name: 'Chicken breast', grams: 100 }]);
    });

    return calls;
  }

  beforeEach(() => {
    mockSendOnDeviceStructured.mockReset();
    mockSearchFoods.mockReset();
    (SettingsService.get as jest.Mock).mockImplementation(async (setting: { type: string }) =>
      setting.type === 'nutrition_display' ? '11101' : 'high'
    );
  });

  afterAll(() =>
    (SettingsService.get as jest.Mock).mockImplementation(async (setting: { type: string }) =>
      setting.type === 'nutrition_display' ? '11101' : 'medium'
    )
  );

  it('takes an added ingredient from the person’s own food instead of estimating it', async () => {
    useFoods([stored('own-olive', 'Olive oil')]);
    const calls = script({
      review: { missingIngredients: [{ name: 'Olive oil', grams: 10 }], corrections: [] },
    });

    const result = await trackMeal(ON_DEVICE, 'chicken');

    expect(calls.review).toBeGreaterThan(0);
    expect(calls.label.length).toBeGreaterThan(0);
    for (const prompt of calls.label) {
      expect(prompt).toContain('Chicken breast');
      expect(prompt).not.toContain('Olive oil');
    }
    const oil = result?.meals[0].ingredients.find((item) => item.name === 'Olive oil');
    expect(oil).toMatchObject({ foodId: 'own-olive', kcal: 88.4 });
  });

  it('still estimates an added ingredient the person has no food for', async () => {
    useFoods([stored('own-olive', 'Olive oil')]);
    const calls = script({
      review: { missingIngredients: [{ name: 'Mystery sauce', grams: 20 }], corrections: [] },
    });

    const result = await trackMeal(ON_DEVICE, 'chicken');

    expect(calls.label.some((prompt) => prompt.includes('Mystery sauce'))).toBe(true);
    const sauce = result?.meals[0].ingredients.find((item) => item.name === 'Mystery sauce');
    expect(sauce?.foodId).toBeUndefined();
    expect(sauce?.kcal).toBeCloseTo(40, 0);
  });
});

describe('trackMeal: a remembered pick', () => {
  const localServer = {
    provider: 'local',
    model: 'llama',
    apiKey: 'k',
    baseUrl: 'http://localhost:1234/v1',
  } as CoachAIConfig;

  beforeEach(() => {
    mockSendOnDeviceStructured.mockReset();
    mockCreate.mockReset();
    mockSearchFoods.mockReset();
    mockSearchFoods.mockResolvedValue([]);
    (SettingsService.get as jest.Mock).mockImplementation(async (setting: { type: string }) =>
      setting.type === 'nutrition_display' ? '11101' : 'medium'
    );
  });

  afterAll(() =>
    (SettingsService.get as jest.Mock).mockImplementation(async (setting: { type: string }) =>
      setting.type === 'nutrition_display' ? '11101' : 'medium'
    )
  );

  it('beats a food id the model claimed, and needs no estimate request', async () => {
    remember({ rice: 'picked-rice' });
    mockSendOnDeviceStructured.mockResolvedValueOnce(
      recipe([{ name: 'Rice', grams: 150, foodId: 'own-rice' }])
    );

    const result = await trackMeal(ON_DEVICE, 'rice');

    expect(mockSendOnDeviceStructured).toHaveBeenCalledTimes(1);
    expect(result?.meals[0].ingredients).toEqual([
      expect.objectContaining({ name: 'Rice', grams: 150, foodId: 'picked-rice', kcal: 300 }),
    ]);
  });

  it('leaves the remembered ingredient out of the estimate request', async () => {
    remember({ rice: 'picked-rice' });
    mockSendOnDeviceStructured
      .mockResolvedValueOnce(
        recipe([
          { name: 'Rice', grams: 100 },
          { name: 'Mystery sauce', grams: 20 },
        ])
      )
      .mockResolvedValueOnce({
        foods: [{ name: 'Mystery sauce', kcal: 200, protein: 1, carbs: 40, fat: 1 }],
      });
    const progress: unknown[] = [];

    await trackMeal(ON_DEVICE, 'rice with sauce', undefined, (step) => progress.push(step));

    expect(mockSendOnDeviceStructured).toHaveBeenCalledTimes(2);
    expect(mockSendOnDeviceStructured.mock.calls[1][1]).not.toContain('Rice');
    expect(progress).toContainEqual({ step: 'estimating', count: 1, matched: 1 });
  });

  it('replaces the model numbers with the food numbers when thinking is off', async () => {
    (SettingsService.get as jest.Mock).mockImplementation(async (setting: { type: string }) =>
      setting.type === 'nutrition_display' ? '11101' : 'off'
    );
    remember({ rice: 'picked-rice' });
    mockSendOnDeviceStructured.mockResolvedValueOnce(
      recipe([{ name: 'Rice', grams: 150, kcal: 100, protein: 2, carbs: 20, fat: 1 } as never])
    );

    const result = await trackMeal(ON_DEVICE, 'rice');

    expect(mockSendOnDeviceStructured).toHaveBeenCalledTimes(1);
    expect(result?.meals[0].ingredients).toEqual([
      expect.objectContaining({ name: 'Rice', grams: 150, foodId: 'picked-rice', kcal: 300 }),
    ]);
  });

  it('asks for no estimate when thinking is off and the model gave only an invented id', async () => {
    (SettingsService.get as jest.Mock).mockImplementation(async (setting: { type: string }) =>
      setting.type === 'nutrition_display' ? '11101' : 'off'
    );
    remember({ rice: 'picked-rice' });
    mockSendOnDeviceStructured.mockResolvedValueOnce(
      recipe([
        {
          name: 'Rice',
          grams: 100,
          foodId: 'invented',
          kcal: 0,
          protein: 0,
          carbs: 0,
          fat: 0,
        } as never,
      ])
    );

    const result = await trackMeal(ON_DEVICE, 'rice');

    expect(mockSendOnDeviceStructured).toHaveBeenCalledTimes(1);
    expect(result?.meals[0].ingredients[0]).toMatchObject({ foodId: 'picked-rice', kcal: 200 });
  });

  it('is used for an ingredient a review adds, with no estimate for it', async () => {
    (SettingsService.get as jest.Mock).mockImplementation(async (setting: { type: string }) =>
      setting.type === 'nutrition_display' ? '11101' : 'high'
    );
    remember({ 'olive oil': 'own-olive' });
    const labelPrompts: string[] = [];
    mockSendOnDeviceStructured.mockImplementation(async (_config, prompt: string) => {
      if (prompt.includes('reviewing a meal estimate')) {
        return { missingIngredients: [{ name: 'Olive oil', grams: 10 }], corrections: [] };
      }

      if (prompt.includes('Nutrition facts labels')) {
        labelPrompts.push(prompt);

        return { foods: [{ name: 'Chicken breast', kcal: 165, protein: 31, carbs: 0, fat: 3.6 }] };
      }

      return recipe([{ name: 'Chicken breast', grams: 100 }]);
    });

    const result = await trackMeal(ON_DEVICE, 'chicken');

    for (const prompt of labelPrompts) {
      expect(prompt).not.toContain('Olive oil');
    }
    expect(result?.meals[0].ingredients.find((item) => item.name === 'Olive oil')).toMatchObject({
      foodId: 'own-olive',
      kcal: 88.4,
    });
  });

  it('never tells the provider which food a name stands for', async () => {
    remember({ 'chicken breast': 'own-chicken' });
    const reply = (value: unknown) => ({
      choices: [{ message: { content: JSON.stringify(value) } }],
    });
    mockCreate
      .mockResolvedValueOnce(
        reply(
          recipe([
            { name: 'Chicken breast', grams: 150 },
            { name: 'Mystery sauce', grams: 20 },
          ])
        )
      )
      .mockResolvedValueOnce(
        reply({
          ingredients: [
            {
              name: 'Mystery sauce',
              grams: 20,
              kcal: 40,
              protein: 0.2,
              carbs: 8,
              fat: 0.2,
              fiber: 0,
            },
          ],
        })
      );

    await trackMeal(localServer, 'chicken with sauce');

    expect(mockCreate).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(mockCreate.mock.calls)).not.toContain('own-chicken');
  });
});
