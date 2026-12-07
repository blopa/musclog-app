import type Food from '@/database/models/Food';
import type FoodPortion from '@/database/models/FoodPortion';
import { ingredientUnit } from '@/database/share/shareRecords';

jest.mock('@/utils/file', () => ({ createThumbnail: jest.fn() }));

const foodWithBasis = (resolvedNutritionBasis: 'per_100g' | 'per_serving') =>
  ({ resolvedNutritionBasis }) as Food;

const portion = { id: 'portion-1' } as FoodPortion;

describe('ingredientUnit', () => {
  it('is a serving for a per-serving food, with or without a portion', () => {
    expect(ingredientUnit(foodWithBasis('per_serving'), undefined)).toBe('serving');
    expect(ingredientUnit(foodWithBasis('per_serving'), portion)).toBe('serving');
  });

  it('is a portion for a per-100g food that carries one', () => {
    expect(ingredientUnit(foodWithBasis('per_100g'), portion)).toBe('portion');
  });

  it('is grams for a per-100g food without a portion', () => {
    expect(ingredientUnit(foodWithBasis('per_100g'), undefined)).toBe('g');
  });
});
