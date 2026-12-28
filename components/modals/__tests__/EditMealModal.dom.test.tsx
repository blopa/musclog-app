import { mockRemember, oats, resetMealReviewMocks, rice } from './mealReviewMocks';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { EditMealModal } from '@/components/modals/EditMealModal';
import { ingredientFromPickedFood } from '@/services/pickedFoodIngredient';

const mockIngredientFromPickedFood = jest.mocked(ingredientFromPickedFood);

describe('EditMealModal', () => {
  beforeEach(resetMealReviewMocks);

  const lunchtime = new Date(2026, 10, 7, 12, 30);

  const renderDraft = (ingredients = [rice, oats]) => {
    const onApply = jest.fn();
    const onClose = jest.fn();
    render(
      <EditMealModal
        meal={{ key: '0', mealType: 'lunch', ingredients }}
        time={lunchtime}
        onClose={onClose}
        onApply={onApply}
      />
    );

    return { onApply, onClose };
  };

  it('asks for no date', () => {
    renderDraft();

    expect(screen.queryByTestId('date-picker-input')).toBeNull();
    expect(screen.getByRole('button', { name: 'food.dayReview.done' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'meals.logMeal' })).toBeNull();
  });

  it('hands the portion applied to the grams to its owner, then closes, logging nothing', async () => {
    const { onApply, onClose } = renderDraft();

    expect((await screen.findAllByText('Saved Oats')).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'set-mass-150' }));
    fireEvent.click(screen.getByRole('button', { name: 'food.dayReview.done' }));

    expect(onApply).toHaveBeenCalledTimes(1);
    const applied = onApply.mock.calls[0][0];
    expect(applied.mealType).toBe('lunch');
    expect(applied.time).toEqual(lunchtime);
    expect(
      applied.ingredients.reduce((total: number, row: { grams: number }) => total + row.grams, 0)
    ).toBeCloseTo(150);
    expect(applied.ingredients[0].grams).toBeCloseTo((92 * 150) / 132);
    expect(applied.ingredients[0].kcal).toBeCloseTo((120 * 150) / 132);
    expect(onClose).toHaveBeenCalled();
    expect(onApply.mock.invocationCallOrder[0]).toBeLessThan(onClose.mock.invocationCallOrder[0]);
    expect(mockRemember).not.toHaveBeenCalled();
  });

  it('reports the changed rows without remembering them', async () => {
    mockIngredientFromPickedFood.mockResolvedValue({
      ok: true,
      value: {
        row: {
          name: 'Oats',
          kcal: 200,
          protein: 9,
          carbs: 30,
          fat: 4,
          grams: 40,
          foodId: 'p1',
        },
      },
    });
    const { onApply } = renderDraft();

    expect((await screen.findAllByText('Saved Oats')).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByTestId('meal-review-edit-1'));
    fireEvent.click(screen.getByText('apply-replace'));
    await waitFor(() => expect(screen.getByTestId('card-kcal').textContent).toBe('320'));
    await waitFor(() => expect(screen.getByText('Arborio Rice, Oats')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'food.dayReview.done' }));

    expect(onApply).toHaveBeenCalledWith(
      expect.objectContaining({ changedRows: [1], mealName: 'Arborio Rice, Oats' })
    );
    expect(mockRemember).not.toHaveBeenCalled();
  });

  it('updates mealName on EditedMeal when a multi-food meal is edited down to one food', async () => {
    const onApply = jest.fn();
    render(
      <EditMealModal
        meal={{ key: '0', mealType: 'lunch', mealName: 'Rice bowl', ingredients: [rice, oats] }}
        time={lunchtime}
        onClose={jest.fn()}
        onApply={onApply}
      />
    );

    expect((await screen.findAllByText('Saved Oats')).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByTestId('meal-review-edit-1'));
    fireEvent.click(screen.getByText('remove-row'));
    await waitFor(() => expect(screen.getAllByText('Arborio Rice').length).toBeGreaterThan(0));
    fireEvent.click(screen.getByRole('button', { name: 'food.dayReview.done' }));

    expect(onApply).toHaveBeenCalledWith(expect.objectContaining({ mealName: 'Arborio Rice' }));
  });

  it('closes at once when nothing changed', () => {
    const { onApply, onClose } = renderDraft();

    fireEvent.click(screen.getByRole('button', { name: 'close-modal' }));

    expect(screen.queryByRole('button', { name: 'confirm-discard' })).toBeNull();
    expect(onClose).toHaveBeenCalled();
    expect(onApply).not.toHaveBeenCalled();
  });

  it('closes without submitting when Done follows no change', async () => {
    const { onApply, onClose } = renderDraft();

    expect((await screen.findAllByText('Saved Oats')).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'food.dayReview.done' }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onApply).not.toHaveBeenCalled();
  });

  it('asks before discarding changes', () => {
    const { onApply, onClose } = renderDraft();

    fireEvent.click(screen.getByRole('button', { name: 'set-mass-150' }));
    fireEvent.click(screen.getByRole('button', { name: 'close-modal' }));

    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'confirm-discard' }));
    expect(onClose).toHaveBeenCalled();
    expect(onApply).not.toHaveBeenCalled();
  });
});
