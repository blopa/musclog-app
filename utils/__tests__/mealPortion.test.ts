import { computeMealScaleFactor, defaultMealAmount, defaultMealPortion } from '@/utils/mealPortion';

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

describe('defaultMealPortion', () => {
  it('uses the prepared weight over the raw grams', () => {
    expect(
      defaultMealPortion({ resolvedNutritionBasis: 'per_recipe', preparedWeightGrams: 640.4 }, 800)
    ).toEqual({ totalGrams: 640, amount: 640 });
  });

  it('falls back to the raw grams when no prepared weight is set', () => {
    expect(
      defaultMealPortion({ resolvedNutritionBasis: 'per_recipe', preparedWeightGrams: null }, 499.6)
    ).toEqual({ totalGrams: 500, amount: 500 });
  });

  it('defaults a per-recipe meal with no grams to 100', () => {
    expect(defaultMealPortion({ resolvedNutritionBasis: 'per_recipe' }, 0)).toEqual({
      totalGrams: 0,
      amount: 100,
    });
  });

  it('defaults a per-serving meal to one serving', () => {
    expect(
      defaultMealPortion({ resolvedNutritionBasis: 'per_serving', recipeServingsCount: 4 }, 800)
    ).toEqual({ totalGrams: 800, amount: 1 });
  });
});
