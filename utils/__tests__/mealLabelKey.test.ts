import enFood from '@/lang/locales/en-us/food.json';
import { MEAL_TYPE_ORDER, mealLabelKey } from '@/utils/mealTypes';

const enMeals: Record<string, string> = enFood.food.meals;

describe('mealLabelKey', () => {
  it.each(MEAL_TYPE_ORDER)('maps %s to a key present in en-us food.json', (mealType) => {
    const key = mealLabelKey(mealType);
    const leaf = key.replace(/^food\.meals\./, '');

    expect(key.startsWith('food.meals.')).toBe(true);
    expect(typeof enMeals[leaf]).toBe('string');
  });
});
