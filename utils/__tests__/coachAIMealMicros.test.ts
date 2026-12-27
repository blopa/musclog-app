import type { CoachAIConfig } from '../coachAI';
import { trackMeal } from '../coachMealEstimate';

const mockCreate = jest.fn();
let mockLevel = 'off';

jest.mock('openai', () => {
  const actual = jest.requireActual('openai');
  const Mock: any = function MockOpenAI() {
    return { chat: { completions: { create: (...args: unknown[]) => mockCreate(...args) } } };
  };

  Object.assign(Mock, actual.default ?? actual);

  return { __esModule: true, default: Mock };
});
jest.mock('../onDeviceAi', () => ({
  sendOnDeviceMessage: jest.fn(),
  sendOnDeviceStructured: jest.fn(),
}));
jest.mock('../gemini', () => ({ configureBasicGenAI: jest.fn() }));
jest.mock('../handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/database/services/DebugDumpService', () => ({
  DebugDumpService: { logJsonEvent: jest.fn() },
}));
jest.mock('@/database/services/AiCustomPromptService', () => ({
  AiCustomPromptService: { getActivePrompts: jest.fn(async () => []) },
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    get: jest.fn(async (setting: { type: string }) =>
      setting.type === 'send_foundation_foods_to_llm' ? false : mockLevel
    ),
    getNutritionDisplay: jest.fn(async () => '11101'),
  },
}));
jest.mock('@/database/services/FoodAliasService', () => ({
  FoodAliasService: {
    findPicks: jest.fn(async () => new Map()),
    findFoodIds: async () => new Map(),
  },
}));
jest.mock('@/database/services/FoodService', () => ({
  FoodService: {
    searchFoodsByTerms: jest.fn(async () => []),
    getLiveFoodsByIds: async () => new Map(),
  },
}));
jest.mock('@/database/services/NutritionService', () => ({
  NutritionService: { normalizeAiMealIngredients: jest.fn(async (rows: unknown[]) => rows) },
}));

const CLOUD: CoachAIConfig = {
  provider: 'openai',
  model: 'm',
  apiKey: 'k',
  language: 'en-US',
};

const answer = (value: unknown) => ({
  choices: [{ message: { content: JSON.stringify(value) }, finish_reason: 'stop' }],
});

const soup = {
  name: 'Tomato soup',
  englishName: 'tomato soup',
  grams: 250,
  kcal: 100,
  protein: 2,
  carbs: 15,
  fat: 3,
  fiber: 2,
  saturatedFat: 1,
  sugar: 10,
  sodiumMg: 750,
  potassiumMg: 500,
};

const SOUP_MICROS = { saturatedFat: 0.4, sugar: 4, sodium: 0.3, potassium: 0.2 };

const reply = (ingredients: unknown[]) =>
  answer({ meals: [{ mealType: 'lunch', mealName: 'Soup', ingredients }] });

describe('the extra nutrients of an AI meal estimate', () => {
  beforeEach(() => {
    mockCreate.mockReset();
    mockLevel = 'off';
  });

  it('reads them per 100 g in the one-request estimate', async () => {
    mockCreate.mockResolvedValueOnce(reply([soup]));

    const result = await trackMeal(CLOUD, 'a bowl of tomato soup');

    expect(mockCreate).toHaveBeenCalledTimes(1);
    const [ingredient] = result!.meals[0].ingredients;
    expect(ingredient.microsPer100g).toEqual(SOUP_MICROS);
    expect(ingredient).not.toHaveProperty('sodiumMg');
  });

  it('takes them from the recheck when the first numbers cannot be right', async () => {
    mockCreate
      .mockResolvedValueOnce(reply([{ ...soup, kcal: 900, sodiumMg: 5 }]))
      .mockResolvedValueOnce(answer({ ingredients: [soup] }));

    const result = await trackMeal(CLOUD, 'a bowl of tomato soup');

    expect(mockCreate).toHaveBeenCalledTimes(2);
    expect(result!.meals[0].ingredients[0]).toMatchObject({
      kcal: 100,
      microsPer100g: SOUP_MICROS,
    });
  });

  it('reads them from the separate estimate of the verified path', async () => {
    mockLevel = 'medium';
    mockCreate.mockImplementation(async (body: { response_format?: unknown }) =>
      JSON.stringify(body.response_format).includes('estimateMissingIngredients')
        ? answer({ ingredients: [soup] })
        : reply([{ name: soup.name, englishName: soup.englishName, grams: soup.grams }])
    );

    const result = await trackMeal(CLOUD, 'a bowl of tomato soup');

    expect(result!.meals[0].ingredients[0].microsPer100g).toEqual(SOUP_MICROS);
  });
});
