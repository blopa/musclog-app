import { SETTINGS } from '@/constants/settingDefinitions';
import type Food from '@/database/models/Food';
import { FoodService } from '@/database/services/FoodService';
import { SettingsService } from '@/database/services/SettingsService';
import AiService from '@/services/AiService';
import { resolveMealPlanIngredients } from '@/services/mealPlanIngredientResolution';
import { generateMealPrepDraft } from '@/services/mealPrepDraft';
import { saveExternalMealPlan } from '@/services/saveExternalMealPlan';
import { type CoachAIConfig, requestStructured } from '@/utils/coachAI';

jest.mock('@/database/services/FoodService', () => ({
  FoodService: { searchFoodsByTerms: jest.fn() },
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { get: jest.fn() },
}));
jest.mock('@/lang/lang', () => ({ __esModule: true, default: { t: (key: string) => key } }));
jest.mock('@/services/AiService', () => ({
  __esModule: true,
  default: { getAiConfig: jest.fn() },
}));
jest.mock('@/services/mealPlanIngredientResolution', () => ({
  resolveMealPlanIngredients: jest.fn(),
}));
jest.mock('@/services/saveExternalMealPlan', () => ({ saveExternalMealPlan: jest.fn() }));
jest.mock('@/utils/aiFailover', () => ({ withFailover: (callback: unknown) => callback }));
jest.mock('@/utils/coachAI', () => ({ requestStructured: jest.fn() }));

const config = { provider: 'openai', language: 'en' } as CoachAIConfig;
const slot = { date: '2026-12-30', mealType: 'lunch' } as const;
const nutrition = { calories: 100, protein: 3, carbs: 20, fat: 1, fiber: 2 };
const ingredient: {
  name: string;
  englishName: string;
  grams: number;
  source: string;
  externalId: string | null;
  nutritionPer100g: typeof nutrition | null;
} = {
  name: 'Corn',
  englishName: 'Corn',
  grams: 150,
  source: 'none',
  externalId: null,
  nutritionPer100g: nutrition,
};
const reply = (rows = [ingredient]) => ({
  kind: 'ok' as const,
  value: { name: 'Corn bowl', instructions: 'Warm the corn.', servings: 2, ingredients: rows },
});

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(AiService.getAiConfig).mockResolvedValue(config);
  jest.mocked(FoodService.searchFoodsByTerms).mockResolvedValue([]);
});

it('previews per-serving estimates without writing or exposing the calendar date', async () => {
  jest.mocked(requestStructured).mockResolvedValue(reply());
  const draft = await generateMealPrepDraft({ ...slot, preferredIngredients: ['Corn'] });

  expect(draft).toMatchObject({
    ...slot,
    ingredients: [{ status: 'estimated', grams: 150, nutritionPer100g: nutrition }],
    nutrients: { calories: 75, carbs: 15 },
  });
  const [, request] = jest.mocked(requestStructured).mock.calls[0];
  expect(request).toMatchObject({
    redactDump: true,
    userMessage: JSON.stringify({
      mealType: 'lunch',
      preferred: ['Corn'],
      excluded: [],
    }),
  });
  expect(saveExternalMealPlan).not.toHaveBeenCalled();
});

it('rejects invalid quantities, exclusions, or an abort before looking up foods', async () => {
  jest.mocked(requestStructured).mockResolvedValueOnce(reply([{ ...ingredient, grams: 0 }]));
  await expect(generateMealPrepDraft(slot)).rejects.toMatchObject({ code: 'invalid-draft' });

  jest.mocked(requestStructured).mockResolvedValueOnce(reply());
  await expect(
    generateMealPrepDraft({ ...slot, excludedIngredients: ['corn'] })
  ).rejects.toMatchObject({
    code: 'excluded-ingredient',
  });

  const controller = new AbortController();
  controller.abort();
  await expect(generateMealPrepDraft({ ...slot, signal: controller.signal })).rejects.toMatchObject(
    {
      name: 'AbortError',
    }
  );
  expect(FoodService.searchFoodsByTerms).not.toHaveBeenCalled();
});

it('rejects provider identity mismatches rather than using nutrition from a different food', async () => {
  jest.mocked(requestStructured).mockResolvedValue(
    reply([
      {
        ...ingredient,
        source: 'off',
        externalId: '01234',
        nutritionPer100g: null,
      },
    ])
  );
  jest.mocked(resolveMealPlanIngredients).mockImplementation(async (plan) => ({
    ...plan,
    recipes: plan.recipes.map((recipe) => ({
      ...recipe,
      ingredients: recipe.ingredients.map((row) => ({
        ...row,
        providerName: 'Chocolate',
        nutritionStatus: 'provider',
        nutritionPer100g: nutrition,
      })),
    })),
  }));

  const draft = await generateMealPrepDraft(slot);
  expect(SettingsService.get).toHaveBeenCalledWith(SETTINGS.foodSearchSource);
  expect(draft.ingredients[0]).toMatchObject({ status: 'unresolved' });
  expect(draft.nutrients).toBeUndefined();
});

it('prefers a matching local food to the AI estimate or any redundant provider request', async () => {
  jest
    .mocked(requestStructured)
    .mockResolvedValue(reply([{ ...ingredient, source: 'usda', externalId: '12345' }]));
  const local = {
    id: 'my-corn',
    name: 'Corn',
    isAiGenerated: false,
    resolvedNutritionBasis: 'per_100g',
    ...nutrition,
    calories: 120,
  } as Food;
  jest.mocked(FoodService.searchFoodsByTerms).mockResolvedValue([local]);
  const draft = await generateMealPrepDraft(slot);
  expect(draft.ingredients[0]).toMatchObject({
    foodId: 'my-corn',
    status: 'matched',
    nutritionPer100g: { calories: 120 },
  });
  expect(draft.nutrients?.calories).toBe(90);
  expect(resolveMealPlanIngredients).not.toHaveBeenCalled();
});
