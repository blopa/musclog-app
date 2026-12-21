import { database } from '@/database/database-instance';
import type { ResolvedMealPlan } from '@/services/mealPlanIngredientResolution';
import { prepareMealPrepImport } from '@/services/mealPrep';
import {
  externalMealServingNutrition,
  saveExternalMealPlan,
} from '@/services/saveExternalMealPlan';

jest.mock('@nozbe/watermelondb', () => ({
  Q: { where: jest.fn(), eq: jest.fn(), oneOf: jest.fn(), take: jest.fn() },
}));
jest.mock('@/database/database-instance', () => ({
  database: { get: jest.fn(), write: jest.fn(), batch: jest.fn() },
}));
jest.mock('@/services/mealPrep', () => ({ prepareMealPrepImport: jest.fn() }));
jest.mock('@/lang/lang', () => ({ DEFAULT_LANG: 'en-US' }));

const plan: ResolvedMealPlan = {
  schema: 'musclog-meal-plan',
  version: 1,
  name: 'Weekday meals',
  recipes: [
    {
      id: 'a',
      name: 'Corn bowl',
      servings: 2,
      instructions: 'Heat the corn.',
      ingredients: [
        {
          source: 'off',
          externalId: '0123456789012',
          name: 'Corn',
          grams: 200,
          nutritionPer100g: { calories: 86, protein: 3, carbs: 19, fat: 1, fiber: 2 },
          nutritionStatus: 'provided-fallback',
        },
      ],
    },
  ],
  meals: [
    { day: 1, mealType: 'lunch', recipeId: 'a', servings: 1 },
    { day: 2, mealType: 'lunch', recipeId: 'a', servings: 0.5 },
  ],
};

const notes = {
  'provided-fallback': 'Unverified plan data',
  'ai-estimate': 'AI estimate',
};

type FakeRecord = { id: string; table: string; [key: string]: unknown };
const mockCommitted: FakeRecord[] = [];
let mockCounter = 0;

beforeEach(() => {
  jest.clearAllMocks();
  mockCommitted.length = 0;
  mockCounter = 0;
  (database.get as jest.Mock).mockImplementation((table: string) => ({
    query: () => ({ fetch: async () => [] }),
    prepareCreate: (initializer: (row: FakeRecord) => void) => {
      const row = { id: String(++mockCounter), table };
      initializer(row);
      return row;
    },
  }));
  (database.write as jest.Mock).mockImplementation((action: () => Promise<unknown>) => action());
  (database.batch as jest.Mock).mockImplementation((...rows: FakeRecord[]) =>
    mockCommitted.push(...rows)
  );
  (prepareMealPrepImport as jest.Mock).mockImplementation(async (rows: object[]) =>
    rows.map((row) => ({ ...row, table: 'meal_prep_records' }))
  );
});

it('calculates the recipe per-serving preview from the final ingredient values', () => {
  expect(externalMealServingNutrition(plan.recipes[0])).toEqual({
    calories: 86,
    protein: 3,
    carbs: 19,
    fat: 1,
    fiber: 2,
  });
});

it('saves fallback provenance and dated plans, not eaten food, in one batch', async () => {
  await saveExternalMealPlan(plan, new Date(2026, 11, 31), notes);
  expect(database.write).toHaveBeenCalledTimes(1);
  expect(database.batch).toHaveBeenCalledTimes(1);
  expect(mockCommitted).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        table: 'foods',
        source: 'openfood',
        externalId: '0123456789012',
        calories: 86,
        nutritionBasis: 'per_100g',
        description: notes['provided-fallback'],
        isAiGenerated: true,
      }),
      expect.objectContaining({ table: 'meals', name: 'Corn bowl', recipeServingsCount: 2 }),
      expect.objectContaining({ table: 'meal_foods', amount: 200 }),
      expect.objectContaining({
        table: 'meal_prep_records',
        date: '2026-12-31',
        mealType: 'lunch',
        servings: 1,
      }),
      expect.objectContaining({
        table: 'meal_prep_records',
        date: '2027-01-01',
        mealType: 'lunch',
        servings: 0.5,
      }),
    ])
  );
  expect(mockCommitted.some(({ table }) => table === 'nutrition_logs')).toBe(false);
});

it('does not save any rows if the meal reservations cannot be prepared', async () => {
  jest.mocked(prepareMealPrepImport).mockRejectedValueOnce(new Error('Invalid slot'));
  await expect(saveExternalMealPlan(plan, new Date(2026, 11, 31), notes)).rejects.toThrow(
    'Invalid slot'
  );
  expect(database.batch).not.toHaveBeenCalled();
});
