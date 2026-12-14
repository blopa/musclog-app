import { computeMealScaleFactor, defaultMealAmount } from '@/utils/mealPortion';

describe('saved meal default portions', () => {
  it.each([
    ['per_serving', 1, 0.25],
    ['per_gram', 1, 0.2],
    ['per_recipe', 500, 1],
  ] as const)('uses the editor default for %s', (resolvedNutritionBasis, amount, scale) => {
    const meal = { resolvedNutritionBasis, recipeServingsCount: 4, servingGrams: 100 };
    const initial = defaultMealAmount(meal, 500);
    expect(initial).toBe(amount);
    expect(computeMealScaleFactor(meal, initial, 500)).toBe(scale);
  });

  it('scales a custom portion independently of the default', () => {
    expect(
      computeMealScaleFactor(
        { resolvedNutritionBasis: 'per_serving', recipeServingsCount: 4 },
        1.5,
        800
      )
    ).toBe(0.375);
    expect(computeMealScaleFactor({ resolvedNutritionBasis: 'per_recipe' }, 200, 800)).toBe(0.25);
  });
});
