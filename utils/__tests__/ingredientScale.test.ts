import { rescaleIngredient } from '@/utils/ingredientScale';

const tomatoes = {
  amount: 400,
  referenceGrams: 400,
  calories: 80,
  protein: 4,
  carbs: 16,
  fat: 0.8,
  fiber: 4,
  sodium: 40,
};

describe('rescaleIngredient', () => {
  it('scales the amount, the weight and every nutrient by the same ratio', () => {
    const scaled = rescaleIngredient(tomatoes, 800);

    expect(scaled).toEqual({
      amount: 800,
      referenceGrams: 800,
      calories: 160,
      protein: 8,
      carbs: 32,
      fat: 1.6,
      fiber: 8,
      sodium: 80,
    });
  });

  it('leaves nutrients that were never set alone', () => {
    expect('sugar' in rescaleIngredient(tomatoes, 200)).toBe(false);
  });

  it('only changes the amount when the new amount cannot scale anything', () => {
    expect(rescaleIngredient(tomatoes, 0)).toEqual({ ...tomatoes, amount: 0 });
    expect(rescaleIngredient({ ...tomatoes, amount: 0 }, 50).calories).toBe(80);
    expect(rescaleIngredient(tomatoes, Number.NaN).calories).toBe(80);
  });

  it('does not touch the original', () => {
    rescaleIngredient(tomatoes, 800);

    expect(tomatoes.amount).toBe(400);
  });
});
