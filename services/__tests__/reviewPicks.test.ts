import { FoodAliasService } from '@/database/services/FoodAliasService';
import { rememberReviewPicks } from '@/services/reviewPicks';
import type { TrackMealIngredient } from '@/utils/coachNutritionTypes';
import { handleError } from '@/utils/handleError';

jest.mock('@/database/services/FoodAliasService', () => ({
  FoodAliasService: { remember: jest.fn(async () => undefined) },
}));

jest.mock('@/utils/handleError', () => ({
  handleError: jest.fn(),
}));

const ingredient = (overrides: Partial<TrackMealIngredient> = {}): TrackMealIngredient => ({
  name: 'Oats',
  grams: 80,
  kcal: 300,
  protein: 10,
  carbs: 48,
  fat: 6,
  ...overrides,
});

describe('reviewPicks', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('remembers changed food and meal picks for a single meal', async () => {
    await rememberReviewPicks([
      {
        ingredients: [
          ingredient({
            name: 'Rolled oats',
            foodId: 'food-1',
            item: { index: 0, name: 'Porridge oats', said: true },
          }),
          ingredient({ name: 'Milk', foodId: 'food-2' }),
          ingredient({ name: 'Smoothie', mealId: 'meal-1' }),
        ],
        changedRows: [0, 2],
      },
    ]);

    expect(FoodAliasService.remember).toHaveBeenCalledTimes(1);
    expect(FoodAliasService.remember).toHaveBeenCalledWith([
      { name: 'Porridge oats', foodId: 'food-1' },
      { name: 'Smoothie', mealId: 'meal-1' },
    ]);
  });

  it('flattens picks across multiple meals into a single FoodAliasService.remember call', async () => {
    await rememberReviewPicks([
      {
        ingredients: [
          ingredient({
            name: 'Rolled oats',
            foodId: 'food-1',
            item: { index: 0, name: 'Morning oats', said: true },
          }),
          ingredient({ name: 'Water' }),
        ],
        changedRows: [0],
      },
      {
        ingredients: [ingredient({ name: 'Unchanged', foodId: 'food-2' })],
        changedRows: undefined,
      },
      {
        ingredients: [
          ingredient({ name: 'Rice bowl', mealId: 'meal-2' }),
          ingredient({ name: 'Chicken breast', foodId: 'food-3' }),
        ],
        changedRows: [0, 1],
      },
    ]);

    expect(FoodAliasService.remember).toHaveBeenCalledTimes(1);
    expect(FoodAliasService.remember).toHaveBeenCalledWith([
      { name: 'Morning oats', foodId: 'food-1' },
      { name: 'Rice bowl', mealId: 'meal-2' },
      { name: 'Chicken breast', foodId: 'food-3' },
    ]);
  });

  it('skips FoodAliasService.remember when no rows produced picks', async () => {
    await rememberReviewPicks([
      { ingredients: [ingredient({ name: 'Oats', foodId: 'food-1' })], changedRows: [] },
      { ingredients: [ingredient({ name: 'Estimated only' })], changedRows: [0] },
    ]);

    expect(FoodAliasService.remember).not.toHaveBeenCalled();
  });

  it('routes persistence errors through handleError without throwing', async () => {
    const failure = new Error('db locked');
    (FoodAliasService.remember as jest.Mock).mockRejectedValueOnce(failure);

    await expect(
      rememberReviewPicks([
        { ingredients: [ingredient({ name: 'Oats', foodId: 'food-1' })], changedRows: [0] },
      ])
    ).resolves.toBeUndefined();

    expect(handleError).toHaveBeenCalledWith(failure, 'reviewPicks.remember', {
      showSnackbar: false,
    });
  });
});
