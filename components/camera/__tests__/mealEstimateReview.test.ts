import {
  mealEstimateReview,
  mealEstimateReviewFromIngredients,
} from '@/components/camera/mealEstimateReview';
import type { TrackMealIngredient, TrackMealResponse } from '@/utils/coachNutritionTypes';

const FALLBACK = 'Breakfast';

function ingredient(overrides: Partial<TrackMealIngredient> = {}): TrackMealIngredient {
  return {
    name: 'Oats',
    grams: 80,
    kcal: 300,
    protein: 10,
    carbs: 50,
    fat: 5,
    ...overrides,
  } as TrackMealIngredient;
}

function resultWith(ingredients: TrackMealIngredient[]): TrackMealResponse {
  return {
    meals: [{ mealType: 'breakfast', mealName: 'Morning meal', ingredients }],
  } as unknown as TrackMealResponse;
}

describe('mealEstimateReview', () => {
  it('uses the single ingredient name as the meal name when nothing was typed', () => {
    const review = mealEstimateReview(resultWith([ingredient({ name: 'Greek yogurt' })]), {
      fallback: FALLBACK,
    });

    expect(review?.mealName).toBe('Greek yogurt');
    expect(review?.ingredients[0].name).toBe('Greek yogurt');
  });

  it('renames a single estimated ingredient to the typed name', () => {
    const review = mealEstimateReview(resultWith([ingredient({ name: 'Oats' })]), {
      name: '  My porridge  ',
      fallback: FALLBACK,
    });

    expect(review?.mealName).toBe('My porridge');
    expect(review?.ingredients).toHaveLength(1);
    expect(review?.ingredients[0].name).toBe('My porridge');
  });

  it('keeps the database food name for a single ingredient with a foodId', () => {
    const review = mealEstimateReview(
      resultWith([ingredient({ name: 'Rolled oats', foodId: 'food-1' })]),
      { name: 'My porridge', fallback: FALLBACK }
    );

    expect(review?.mealName).toBe('Rolled oats');
    expect(review?.ingredients[0].name).toBe('Rolled oats');
  });

  it('uses the typed name for a multi-ingredient meal', () => {
    const review = mealEstimateReview(
      resultWith([ingredient({ name: 'Oats' }), ingredient({ name: 'Milk', grams: 200 })]),
      { name: 'Porridge bowl', fallback: FALLBACK }
    );

    expect(review?.mealName).toBe('Porridge bowl');
    expect(review?.ingredients.map((item) => item.name)).toEqual(['Oats', 'Milk']);
  });

  it('falls back to the meal name for a multi-ingredient meal with no typed name', () => {
    const review = mealEstimateReview(
      resultWith([ingredient({ name: 'Oats' }), ingredient({ name: 'Milk' })]),
      { name: '   ', fallback: FALLBACK }
    );

    expect(review?.mealName).toBe('Morning meal');
    expect(review?.ingredients).toHaveLength(2);
  });

  it('returns null without a result or without ingredients', () => {
    expect(mealEstimateReview(null, { fallback: FALLBACK })).toBeNull();
    expect(mealEstimateReview(resultWith([]), { fallback: FALLBACK })).toBeNull();
  });

  it('uses fallback when mealName, dishes, and mealType are empty', () => {
    const review = mealEstimateReviewFromIngredients(
      [ingredient({ name: 'Oats' }), ingredient({ name: 'Milk', grams: 200 })],
      { name: '   ', dishes: [], fallback: 'Custom meal' }
    );

    expect(review?.mealName).toBe('Custom meal');
  });

  it('uses fallback in mealEstimateReview when mealName, dishes, and mealType are all empty', () => {
    const emptyNameResult = {
      meals: [
        {
          mealType: '',
          mealName: '',
          ingredients: [ingredient({ name: 'Oats' }), ingredient({ name: 'Milk', grams: 200 })],
        },
      ],
    } as unknown as TrackMealResponse;

    const review = mealEstimateReview(emptyNameResult, { fallback: FALLBACK });

    expect(review?.mealName).toBe(FALLBACK);
  });
});
