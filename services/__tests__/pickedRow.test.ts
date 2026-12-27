import type Meal from '@/database/models/Meal';
import type { UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import { ingredientFromPickedFood } from '@/services/pickedFoodIngredient';
import { pickedDraft, pickedRow } from '@/services/pickedRow';
import { savedRow } from '@/services/savedItemMatch';
import type { TrackMealIngredient } from '@/utils/coachAI';

jest.mock('@/services/pickedFoodIngredient', () => ({ ingredientFromPickedFood: jest.fn() }));
jest.mock('@/services/savedItemMatch', () => ({ savedRow: jest.fn() }));

const mockFromFood = jest.mocked(ingredientFromPickedFood);
const mockSavedRow = jest.mocked(savedRow);

const food = { food: { name: 'Oats', source: 'local' } as UnifiedFoodResult };
const meal = { meal: { id: 'meal-1' } as Meal };
const base: TrackMealIngredient = {
  name: 'Rice',
  grams: 80,
  kcal: 100,
  protein: 2,
  carbs: 20,
  fat: 1,
  volume: { enteredUnit: 'cup', enteredAmount: 1 },
};

const perGram = (grams: number): TrackMealIngredient => ({
  name: 'Oats saved',
  grams,
  kcal: grams * 4,
  protein: grams * 0.1,
  carbs: grams * 0.6,
  fat: grams * 0.07,
  fiber: 0,
  foodId: 'food-1',
});

beforeEach(() => {
  jest.clearAllMocks();
  mockFromFood.mockImplementation(async (row) => ({
    ok: true,
    value: { row: perGram(row.grams) },
  }));
});

describe('pickedRow', () => {
  it('keeps the amount the person had', async () => {
    const result = await pickedRow(food, { base, keepsGrams: true });

    expect(result).toMatchObject({ ok: true, value: { row: { grams: 80 } } });
    expect(mockSavedRow).not.toHaveBeenCalled();
  });

  it('takes the usual amount of a food when nothing was said', async () => {
    mockSavedRow.mockResolvedValue(perGram(40));

    const result = await pickedRow(food, { base, keepsGrams: false });

    expect(mockSavedRow).toHaveBeenCalledWith({ kind: 'food', id: 'food-1' }, undefined, undefined);
    expect(result).toMatchObject({ ok: true, value: { row: { grams: 40 } } });
  });

  it('refuses a meal that cannot be read', async () => {
    mockSavedRow.mockResolvedValue(null);

    await expect(pickedRow(meal, { base, keepsGrams: true })).resolves.toEqual({
      ok: false,
      reason: 'mealUnusable',
    });
  });
});

describe('pickedDraft', () => {
  it('names a picked food as it was picked and drops the old volume', async () => {
    const result = await pickedDraft(food, base, 'Your food');

    expect(result).toMatchObject({
      ok: true,
      value: {
        name: 'Oats',
        grams: 80,
        sourceLabel: 'Your food',
        origin: { foodId: 'food-1' },
        volume: undefined,
        nutritionPer100g: { calories: 400 },
      },
    });
  });
});
