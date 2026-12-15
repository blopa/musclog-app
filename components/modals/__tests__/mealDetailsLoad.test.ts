import { ingredientLabels, readMealDetails } from '@/components/modals/mealDetailsLoad';
import type Meal from '@/database/models/Meal';
import { resolveMeals } from '@/database/services/mealResolution';

jest.mock('@/database/services/mealResolution', () => ({ resolveMeals: jest.fn() }));

const mockResolveMeals = resolveMeals as jest.MockedFunction<typeof resolveMeals>;

const NUTRIENTS = { calories: 100, protein: 10, carbs: 5, fat: 2, fiber: 1 };

function meal(): Meal {
  return {
    id: 'meal-1',
    preparedWeightGrams: undefined,
    resolvedNutritionBasis: 'per_serving',
  } as unknown as Meal;
}

function resolvedWith(foods: unknown[], subrecipes: unknown[]) {
  return new Map([
    ['meal-1', { totalNutrients: NUTRIENTS, rawGrams: 300, foods, subrecipes }],
  ]) as unknown as Awaited<ReturnType<typeof resolveMeals>>;
}

const translate = (language: string) =>
  ((key: string, options?: { name?: string }) =>
    options?.name ? `${language}:${key}:${options.name}` : `${language}:${key}`) as never;

describe('readMealDetails', () => {
  it('keeps the ingredient names as they are stored, without translating anything', async () => {
    mockResolveMeals.mockResolvedValue(
      resolvedWith(
        [
          { food: { name: ' Oats ' }, referenceGrams: 50, nutrients: NUTRIENTS },
          { food: null, referenceGrams: 20, nutrients: NUTRIENTS },
        ],
        [{ row: { amountG: 80 }, meal: { name: 'Sauce' }, nutrients: NUTRIENTS }]
      )
    );

    const details = await readMealDetails(meal());

    expect(details.ingredients.map(({ name, isRecipe }) => ({ name, isRecipe }))).toEqual([
      { name: 'Oats', isRecipe: false },
      { name: '', isRecipe: false },
      { name: 'Sauce', isRecipe: true },
    ]);
    expect(details.totalGrams).toBe(300);
  });
});

describe('ingredientLabels', () => {
  const ingredients = [
    { name: 'Oats', isRecipe: false, grams: 50, kcal: 1, protein: 1, carbs: 1, fat: 1 },
    { name: '', isRecipe: false, grams: 20, kcal: 1, protein: 1, carbs: 1, fat: 1 },
    { name: 'Sauce', isRecipe: true, grams: 80, kcal: 1, protein: 1, carbs: 1, fat: 1 },
    { name: '', isRecipe: true, grams: 10, kcal: 1, protein: 1, carbs: 1, fat: 1 },
  ];

  it('labels each ingredient in the language it is asked for', () => {
    expect(ingredientLabels(ingredients, translate('en')).map(({ name }) => name)).toEqual([
      'Oats',
      'en:food.unknownFood',
      'en:food.recipe.ingredientName:Sauce',
      'en:food.recipe.ingredientName:en:food.recipe.deletedName',
    ]);
    expect(ingredientLabels(ingredients, translate('de'))[1].name).toBe('de:food.unknownFood');
  });

  it('leaves the figures alone', () => {
    expect(ingredientLabels(ingredients, translate('en'))[0]).toEqual({
      name: 'Oats',
      grams: 50,
      kcal: 1,
      protein: 1,
      carbs: 1,
      fat: 1,
    });
  });
});
