import type { GenerateMealPlanResponse } from '@/utils/coachNutritionTypes';
import { prepareMealPlan, saveMealPlan, summarizeMealPlanMeal } from '@/utils/nutritionAI';

const mockNormalize = jest.fn();
const mockSaveMeal = jest.fn();
const mockDeleteMeal = jest.fn();

jest.mock('@/database/services/NutritionService', () => ({
  NutritionService: { normalizeAiMealIngredients: (...args: unknown[]) => mockNormalize(...args) },
}));
jest.mock('@/database/services/MealService', () => ({
  MealService: { deleteMeal: (...args: unknown[]) => mockDeleteMeal(...args) },
}));
jest.mock('@/services/generatedMealSaving', () => ({
  saveGeneratedMeal: (...args: unknown[]) => mockSaveMeal(...args),
}));

const oats = { name: 'Oats', grams: 80, kcal: 300, protein: 10, carbs: 48, fat: 6, fiber: 8 };
const meal = (name: string, ingredients = [oats]) => ({ name, description: '', ingredients });

describe('meal plan saving', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    mockNormalize.mockImplementation(async (ingredients: unknown) => ingredients);
  });

  it('prepares a plan without saving any meal, leaving out meals with no food', async () => {
    const plan = await prepareMealPlan({
      description: 'High protein',
      meals: [
        { ...meal('Porridge'), day: 1 },
        { ...meal('Nothing', []), day: 2 },
      ],
    } as unknown as GenerateMealPlanResponse);

    expect(plan).toEqual({ description: 'High protein', meals: [meal('Porridge (Day 1)')] });
    expect(mockSaveMeal).not.toHaveBeenCalled();
  });

  it('counts fiber into the carbs it shows, as the saved meal does', () => {
    expect(summarizeMealPlanMeal('0', meal('Porridge'))).toEqual({
      id: '0',
      name: 'Porridge',
      calories: 300,
      protein: 10,
      carbs: 56,
      fats: 6,
    });
  });

  it('saves every reviewed meal', async () => {
    mockSaveMeal.mockResolvedValueOnce({ id: 'a' }).mockResolvedValueOnce({ id: 'b' });

    const saved = await saveMealPlan({ description: '', meals: [meal('One'), meal('Two')] });

    expect(saved.map(({ id, name }) => [id, name])).toEqual([
      ['a', 'One'],
      ['b', 'Two'],
    ]);
  });

  it('takes back the meals already saved when one fails', async () => {
    mockSaveMeal.mockResolvedValueOnce({ id: 'a' }).mockRejectedValueOnce(new Error('full'));

    await expect(
      saveMealPlan({ description: '', meals: [meal('One'), meal('Two')] })
    ).rejects.toThrow('full');
    expect(mockDeleteMeal.mock.calls).toEqual([['a']]);
  });
});
