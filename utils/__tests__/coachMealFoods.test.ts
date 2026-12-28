import { FoodAliasService } from '@/database/services/FoodAliasService';
import { FoodService } from '@/database/services/FoodService';
import { NutritionService } from '@/database/services/NutritionService';
import { type CoachAIConfig, reportAiError } from '@/utils/coachAI';
import { matchIngredientsToKnownFoods } from '@/utils/coachMealFoods';

jest.mock('@/database/services/FoodService', () => ({
  FoodService: {
    searchFoods: jest.fn(),
    searchFoodsByTerms: jest.fn(),
  },
}));

jest.mock('@/utils/coachAI', () => ({ reportAiError: jest.fn() }));

jest.mock('@/database/services/FoodAliasService', () => ({
  FoodAliasService: { findFoodIds: jest.fn() },
}));

jest.mock('@/database/services/NutritionService', () => ({
  NutritionService: {
    normalizeAiMealIngredients: jest.fn(async (ingredients: unknown[]) => ingredients),
    getMostRecentlyLoggedFoodId: jest.fn(),
  },
}));

const CLOUD = { provider: 'openai', model: 'm', apiKey: 'k' } as CoachAIConfig;
const matchOwnFoods = (ingredients: Parameters<typeof matchIngredientsToKnownFoods>[1]) =>
  matchIngredientsToKnownFoods(CLOUD, ingredients);

const mockSearchFoodsByTerms = FoodService.searchFoodsByTerms as jest.Mock;
const mockNormalize = NutritionService.normalizeAiMealIngredients as jest.Mock;
const mockLastLogged = NutritionService.getMostRecentlyLoggedFoodId as jest.Mock;
const mockFindRemembered = FoodAliasService.findFoodIds as jest.Mock;

const remembered = (pairs: Record<string, string>) =>
  mockFindRemembered.mockResolvedValue(new Map(Object.entries(pairs)));

beforeEach(() => remembered({}));

const food = (id: string, name: string) => ({
  id,
  name,
  calories: 130,
  protein: 3,
  carbs: 28,
  fat: 0.3,
  fiber: 0,
  nutritionBasis: 'per_100g',
});

describe('coachMealFoods batched lookup', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('batches all ingredients in matchIngredientsToKnownFoods into a single query with one deduplicated term each', async () => {
    mockSearchFoodsByTerms.mockResolvedValue([
      {
        id: 'f-chicken',
        name: 'Chicken breast',
        calories: 165,
        protein: 31,
        carbs: 0,
        fat: 3.6,
        fiber: 0,
        nutritionBasis: 'per_100g',
      },
      {
        id: 'f-oil',
        name: 'Olive oil',
        calories: 884,
        protein: 0,
        carbs: 0,
        fat: 100,
        fiber: 0,
        nutritionBasis: 'per_100g',
      },
    ]);
    mockNormalize.mockImplementation(async (stubs: { foodId: string }[]) =>
      stubs.map((stub) => ({ ...stub, kcal: 100 }))
    );

    const res = await matchOwnFoods([
      { name: 'Chicken breast', grams: 150 },
      { name: 'Chicken thigh', grams: 100 },
      { name: 'Olive oil', grams: 10 },
    ]);

    expect(mockSearchFoodsByTerms).toHaveBeenCalledTimes(1);
    expect(mockSearchFoodsByTerms).toHaveBeenCalledWith(['chicken', 'olive'], {
      includeDescription: true,
    });
    expect(res.matched.map((item) => item.foodId)).toEqual(['f-chicken', 'f-oil']);
    expect(res.unmatched).toEqual([{ name: 'Chicken thigh', grams: 100 }]);
    expect(reportAiError).not.toHaveBeenCalled();
  });
});

describe('matchIngredientsToKnownFoods with several equally good foods', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockNormalize.mockImplementation(async (stubs: unknown[]) => stubs);
  });

  const rice = [{ name: 'Basmati rice', grams: 92 }];

  it('takes the one logged last when they share the name', async () => {
    mockSearchFoodsByTerms.mockResolvedValue([
      food('older', 'Basmati rice'),
      food('recent', 'Rice, basmati'),
    ]);
    mockLastLogged.mockResolvedValue('recent');

    const res = await matchOwnFoods(rice);

    expect(mockLastLogged).toHaveBeenCalledWith(['older', 'recent']);
    expect(res.matched.map((item) => item.foodId)).toEqual(['recent']);
    expect(res.unmatched).toEqual([]);
  });

  it('leaves them unmatched when none of them was ever logged', async () => {
    mockSearchFoodsByTerms.mockResolvedValue([
      food('a', 'Basmati rice'),
      food('b', 'Basmati rice'),
    ]);
    mockLastLogged.mockResolvedValue(undefined);

    const res = await matchOwnFoods(rice);

    expect(res.matched).toEqual([]);
    expect(res.unmatched).toEqual(rice);
    expect(reportAiError).not.toHaveBeenCalled();
  });

  it('does not let history choose between differently named foods', async () => {
    mockSearchFoodsByTerms.mockResolvedValue([
      food('a', 'Basmati rice pudding'),
      food('b', 'Basmati rice salad'),
    ]);
    mockLastLogged.mockResolvedValue('a');

    const res = await matchOwnFoods(rice);

    expect(mockLastLogged).not.toHaveBeenCalled();
    expect(res.matched).toEqual([]);
  });
});

describe('matchIngredientsToKnownFoods with a remembered pick', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockNormalize.mockImplementation(async (stubs: unknown[]) => stubs);
  });

  const rice = [{ name: 'Basmati rice', grams: 92 }];

  it('takes it over a name match, without searching for that ingredient', async () => {
    remembered({ 'basmati rice': 'picked' });
    mockSearchFoodsByTerms.mockResolvedValue([food('exact', 'Basmati rice')]);

    const res = await matchOwnFoods(rice);

    expect(res.matched).toEqual([expect.objectContaining({ foodId: 'picked', grams: 92 })]);
    expect(res.unmatched).toEqual([]);
    expect(mockSearchFoodsByTerms).not.toHaveBeenCalled();
  });

  it('takes it over the last logged of two equally good foods', async () => {
    remembered({ 'basmati rice': 'picked' });
    mockSearchFoodsByTerms.mockResolvedValue([
      food('older', 'Basmati rice'),
      food('recent', 'Rice, basmati'),
    ]);
    mockLastLogged.mockResolvedValue('recent');

    const res = await matchOwnFoods(rice);

    expect(res.matched.map((item) => item.foodId)).toEqual(['picked']);
    expect(mockLastLogged).not.toHaveBeenCalled();
  });

  it('asks for the name and the English name, and prefers the name', async () => {
    remembered({ arroz: 'by-name', rice: 'by-english' });

    const res = await matchOwnFoods([{ name: 'Arroz', englishName: 'rice', grams: 100 }]);

    expect(mockFindRemembered).toHaveBeenCalledWith(['Arroz', 'rice']);
    expect(res.matched.map((item) => item.foodId)).toEqual(['by-name']);
  });

  it('finds it by the English name when the name has none', async () => {
    remembered({ rice: 'by-english' });

    const res = await matchOwnFoods([{ name: 'Рис', englishName: 'Rice', grams: 100 }]);

    expect(res.matched.map((item) => item.foodId)).toEqual(['by-english']);
  });

  it('estimates an ingredient whose remembered food is gone by the time it is read', async () => {
    remembered({ 'basmati rice': 'gone' });
    mockNormalize.mockImplementation(async (stubs: { foodId?: string }[]) =>
      stubs.map(({ foodId: _, ...stub }) => stub)
    );

    const res = await matchOwnFoods(rice);

    expect(res.matched).toEqual([]);
    expect(res.unmatched).toEqual(rice);
  });

  it('matches by name as usual when the picks cannot be read', async () => {
    mockFindRemembered.mockRejectedValue(new Error('database is closed'));
    mockSearchFoodsByTerms.mockResolvedValue([food('exact', 'Basmati rice')]);

    const res = await matchOwnFoods(rice);

    expect(res.matched.map((item) => item.foodId)).toEqual(['exact']);
    expect(reportAiError).toHaveBeenCalledWith(expect.any(Error), 'coachAI.rememberedFoods');
  });
});
