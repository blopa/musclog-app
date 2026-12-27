import { act, renderHook } from '@testing-library/react';

import type Meal from '@/database/models/Meal';
import { useMealReview } from '@/hooks/useMealReview';
import type { MealReviewEdit } from '@/hooks/useMealReviewFoods';
import { useGuardedPick } from '@/hooks/usePickedFoodReplacement';
import { savedRow } from '@/services/savedItemMatch';
import { draftFromTracked } from '@/utils/trackedIngredientDraft';

jest.mock('@/hooks/usePickedFoodReplacement', () => {
  const runPick = jest.fn();

  return { useGuardedPick: () => runPick };
});
jest.mock('@/hooks/useStoredFoods', () => ({ useStoredFoods: () => () => undefined }));
jest.mock('@/services/pickedFoodIngredient', () => ({ ingredientFromPickedFood: jest.fn() }));
jest.mock('@/services/savedItemMatch', () => ({ savedRow: jest.fn() }));

const ingredients = [{ name: 'Rice', grams: 100, kcal: 130, protein: 3, carbs: 28, fat: 1 }];

function keptReview() {
  let edit: MealReviewEdit = {};
  const onEdit = (patch: MealReviewEdit) => {
    edit = { ...edit, ...patch };
  };

  return {
    open: () => renderHook(() => useMealReview({ ingredients, reviewEdit: { edit, onEdit } })),
    edit: () => edit,
  };
}

describe('a single food cleared to 0 g in a review that is kept', () => {
  it('shows nothing to log', () => {
    const review = keptReview();
    const { result, rerender } = review.open();

    act(() => result.current.setSingleFoodAmount({ amount: 0 }));
    rerender();

    expect(result.current.portionGrams).toBe(0);
    expect(result.current.totals.calories).toBe(0);
    expect(result.current.hasAmount).toBe(false);
    expect(result.current.reviewedIngredients()[0]).toMatchObject({ grams: 0, kcal: 0 });
  });

  it('gets its numbers back after the review is closed and opened again', () => {
    const review = keptReview();
    const first = review.open();
    act(() => first.result.current.setSingleFoodAmount({ amount: 0 }));
    first.unmount();

    const second = review.open();
    act(() => second.result.current.setSingleFoodAmount({ amount: 150 }));
    second.rerender();

    expect(second.result.current.portionGrams).toBe(150);
    expect(second.result.current.totals.calories).toBeCloseTo(195);
    expect(second.result.current.hasAmount).toBe(true);
    expect(review.edit().portionGrams).toBeUndefined();
  });

  it('is edited at 0 g with the per 100 g figures it had before', () => {
    const review = keptReview();
    const { result, rerender } = review.open();
    act(() => result.current.setSingleFoodAmount({ amount: 0 }));
    rerender();

    act(() => result.current.startEdit(0));

    expect(result.current.editor?.target.grams).toBe(0);
    expect(result.current.editor?.target.row).toMatchObject({ grams: 100, kcal: 130 });
  });

  it('gets the right calories from an amount typed in the row editor', () => {
    const review = keptReview();
    const { result, rerender } = review.open();
    act(() => result.current.setSingleFoodAmount({ amount: 0 }));
    rerender();
    act(() => result.current.startEdit(0));

    const { row } = result.current.editor!.target;
    act(() =>
      result.current.editor!.onApply({
        ...draftFromTracked(row, row.name, ''),
        grams: 200,
      })
    );
    rerender();

    expect(result.current.totals.calories).toBeCloseTo(260);
    expect(result.current.portionGrams).toBe(200);
  });
});

describe('a cleared food replaced from the review', () => {
  beforeEach(() => {
    jest.mocked(useGuardedPick()).mockImplementation(async (_scope, resolve) => {
      const result = await resolve();

      return result.ok ? result.value : null;
    });
  });

  it('stays at 0 g and takes the new figures when given an amount', async () => {
    jest.mocked(savedRow).mockImplementation(async (_candidate, grams) => ({
      name: 'Pasta',
      grams: grams!,
      kcal: grams! * 2,
      protein: 0,
      carbs: 0,
      fat: 0,
      mealId: 'meal-1',
    }));
    const review = keptReview();
    const { result, rerender } = review.open();
    act(() => result.current.setSingleFoodAmount({ amount: 0 }));
    rerender();

    act(() => result.current.startChange([0]));
    await act(() => result.current.replace({ meal: { id: 'meal-1' } as Meal }));
    rerender();

    expect(result.current.rows[0].name).toBe('Pasta');
    expect(result.current.portionGrams).toBe(0);
    expect(result.current.hasAmount).toBe(false);

    act(() => result.current.setSingleFoodAmount({ amount: 50 }));
    rerender();

    expect(result.current.totals.calories).toBeCloseTo(100);
  });
});
