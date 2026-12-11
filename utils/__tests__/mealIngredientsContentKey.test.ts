import { type FoodIngredient, ingredientsContentKey } from '@/utils/mealIngredients';

function food(localId: string, overrides: Partial<FoodIngredient> = {}): FoodIngredient {
  return {
    kind: 'food',
    localId,
    name: 'Olive oil',
    foodId: 'food-1',
    amount: 100,
    referenceGrams: 100,
    isPerServing: false,
    calories: 130,
    protein: 0,
    carbs: 0,
    fat: 14,
    fiber: 0,
    foodGramsPerMl: 1,
    ...overrides,
  };
}

describe('ingredientsContentKey', () => {
  it('ignores local ids, so a row added again is the same ingredient', () => {
    expect(ingredientsContentKey([food('a')])).toBe(ingredientsContentKey([food('b')]));
  });

  it('treats removing a food and adding the same food back as no change', () => {
    const oil = food('oil', { name: 'Olive oil', foodId: 'food-oil' });
    const rice = food('rice', { name: 'Rice', foodId: 'food-rice' });
    const readded = food('rice-again', { name: 'Rice', foodId: 'food-rice' });
    expect(ingredientsContentKey([oil, readded])).toBe(ingredientsContentKey([oil, rice]));
  });

  it('ignores the order the ingredients were re-added in', () => {
    const rice = food('r', { name: 'Rice', foodId: 'food-rice' });
    const egg = food('e', { name: 'Egg', foodId: 'food-egg' });
    expect(ingredientsContentKey([rice, egg])).toBe(ingredientsContentKey([egg, rice]));
  });

  it('sees a changed amount', () => {
    expect(ingredientsContentKey([food('a', { amount: 120, referenceGrams: 120 })])).not.toBe(
      ingredientsContentKey([food('a')])
    );
  });

  it('sees an added or removed ingredient', () => {
    expect(ingredientsContentKey([food('a'), food('b', { foodId: 'food-2' })])).not.toBe(
      ingredientsContentKey([food('a')])
    );
    expect(ingredientsContentKey([])).not.toBe(ingredientsContentKey([food('a')]));
  });
});
