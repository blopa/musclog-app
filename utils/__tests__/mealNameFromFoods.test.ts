import { MEAL_NAME_MAX } from '@/utils/aiFoodLog/contract';
import { mealNameFromFoods } from '@/utils/mealNameFromFoods';

const foods = (...names: string[]) => names.map((name) => ({ name }));

describe('mealNameFromFoods', () => {
  it('names one food after itself, whatever the meal was called', () => {
    expect(mealNameFromFoods(foods('Oats'), 'Breakfast bowl')).toBe('Oats');
  });

  it('keeps the name given to several foods', () => {
    expect(mealNameFromFoods(foods('Oats', 'Milk'), 'Porridge')).toBe('Porridge');
  });

  it('joins the names of several foods without a meal name', () => {
    expect(mealNameFromFoods(foods('Oats', 'Milk'))).toBe('Oats, Milk');
  });

  it('keeps a joined name within the meal-name limit', () => {
    const name = mealNameFromFoods(
      foods(...Array.from({ length: 12 }, (_, index) => `Ingredient number ${index}`))
    );

    expect(name.length).toBeLessThanOrEqual(MEAL_NAME_MAX);
    expect(name.endsWith('…')).toBe(true);
  });
});
