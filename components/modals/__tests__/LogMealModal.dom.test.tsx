import {
  mockGetLiveFoodsByIds,
  mockLastReplacedDraft,
  mockRemember,
  mockSavedRow,
  mockShowSnackbar,
  oats,
  resetMealReviewMocks,
  rice,
} from './mealReviewMocks';

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

import { LogMealModal } from '@/components/modals/LogMealModal';
import { ingredientFromPickedFood } from '@/services/pickedFoodIngredient';
import { handleError } from '@/utils/handleError';

const mockIngredientFromPickedFood = jest.mocked(ingredientFromPickedFood);
const mockHandleError = jest.mocked(handleError);

const milk = { name: 'Milk', kcal: 80, protein: 3, carbs: 5, fat: 3, grams: 100 };
const totalGrams = (rows: readonly { grams: number }[]) =>
  rows.reduce((total, row) => total + row.grams, 0);

function renderModal(
  ingredients: Parameters<typeof LogMealModal>[0]['ingredients'],
  onLogMeal = jest.fn(),
  onClose = jest.fn()
) {
  return render(
    <LogMealModal
      onClose={onClose}
      onSubmit={onLogMeal}
      mealName="Breakfast"
      ingredients={ingredients}
    />
  );
}

describe('LogMealModal', () => {
  beforeEach(resetMealReviewMocks);

  it('shows and logs the edits its owner holds', async () => {
    const onLogMeal = jest.fn();
    render(
      <LogMealModal
        onClose={jest.fn()}
        onSubmit={onLogMeal}
        ingredients={[rice]}
        reviewEdit={{
          edit: { ingredients: [oats], changedRows: [0], portionGrams: 80 },
          onEdit: jest.fn(),
        }}
      />
    );

    expect((await screen.findAllByText('Saved Oats')).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'food.estimateReview.logFood' }));

    await waitFor(() =>
      expect(onLogMeal).toHaveBeenCalledWith(
        expect.objectContaining({
          ingredients: [expect.objectContaining({ name: 'Oats', foodId: 'f2', grams: 80 })],
          changedRows: [0],
        })
      )
    );
  });

  it('leaves the owner edit alone when a row is opened and closed after an amount was typed', async () => {
    const onEdit = jest.fn();
    render(
      <LogMealModal
        onClose={jest.fn()}
        onSubmit={jest.fn()}
        ingredients={[rice]}
        reviewEdit={{ edit: { ingredients: [oats], portionGrams: 80 }, onEdit }}
      />
    );

    await screen.findAllByText('Saved Oats');
    fireEvent.click(screen.getByTestId('meal-review-edit-0'));
    expect(screen.getByText(/details:Saved Oats\|80\|/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'close-details' }));

    expect(onEdit).not.toHaveBeenCalled();
  });

  it('writes the typed amount into the rows once a row is changed, and drops the override', async () => {
    const onEdit = jest.fn();
    render(
      <LogMealModal
        onClose={jest.fn()}
        onSubmit={jest.fn()}
        ingredients={[rice]}
        reviewEdit={{ edit: { ingredients: [oats], portionGrams: 80 }, onEdit }}
      />
    );

    await screen.findAllByText('Saved Oats');
    fireEvent.click(screen.getByTestId('meal-review-edit-0'));
    fireEvent.click(screen.getByRole('button', { name: 'apply-more' }));

    expect(onEdit).toHaveBeenCalledWith(
      expect.objectContaining({
        ingredients: [expect.objectContaining({ name: 'Oats', grams: 90 })],
        portionGrams: undefined,
      })
    );
  });

  it('shows the stored food name for a single ingredient with a foodId', async () => {
    renderModal([rice]);

    expect((await screen.findAllByText('Arborio Rice')).length).toBeGreaterThan(0);
    expect(screen.getByText('food.estimateReview.yourFood')).toBeTruthy();
    expect(screen.getByText('none')).toBeTruthy();
    expect(screen.getAllByText('food.estimateReview.logFood')).toHaveLength(2);
    expect(mockGetLiveFoodsByIds).toHaveBeenCalledTimes(1);
    expect(mockGetLiveFoodsByIds).toHaveBeenCalledWith(['f1']);
  });

  it('shows the ingredient name for a single new food without a foodId', async () => {
    renderModal([{ name: 'Rice', kcal: 120, protein: 3, carbs: 26, fat: 0, grams: 92 }]);

    expect(within(screen.getByTestId('meal-review-edit-0')).getByText('Rice')).toBeTruthy();
    expect(screen.getByText('food.estimateReview.estimate')).toBeTruthy();
    expect(screen.getByText('none')).toBeTruthy();
    expect(mockGetLiveFoodsByIds).not.toHaveBeenCalled();
  });

  it('shows no source label when the stored food is missing', async () => {
    mockGetLiveFoodsByIds.mockResolvedValue(new Map());

    renderModal([rice]);

    await waitFor(() => expect(mockGetLiveFoodsByIds).toHaveBeenCalledWith(['f1']));
    expect(within(screen.getByTestId('meal-review-edit-0')).getByText('Rice')).toBeTruthy();
    expect(screen.queryByText('food.estimateReview.yourFood')).toBeNull();
    expect(screen.queryByText('food.estimateReview.savedEstimate')).toBeNull();
    expect(screen.queryByText('food.estimateReview.estimate')).toBeNull();
  });

  it('credits the food table once when rows use its numbers', () => {
    renderModal([
      { ...milk, tableFoodCode: 61 },
      { ...milk, name: 'Rice', tableFoodCode: 4501 },
    ]);

    expect(screen.getAllByText('foodSearch.credit.cnfTable')).toHaveLength(1);
  });

  it('names the food table entry behind a row in place of the estimate label', () => {
    renderModal([
      { ...milk, tableFoodCode: 61 },
      { ...milk, name: 'Rice' },
    ]);

    expect(
      within(screen.getByTestId('meal-review-edit-0')).getByText(
        '80 kcal · Milk, fluid, partly skimmed, 2% M.F.'
      )
    ).toBeTruthy();
    expect(
      within(screen.getByTestId('meal-review-edit-1')).getByText(
        '80 kcal · food.estimateReview.estimate'
      )
    ).toBeTruthy();
  });

  it('names no food table entry on a row with a stored food', async () => {
    renderModal([{ ...rice, tableFoodCode: 4501 }]);

    await screen.findAllByText('Arborio Rice');
    expect(screen.queryByText(/Grains, wheat flour/)).toBeNull();
  });

  it('gives the row details the food table entry as its source', () => {
    renderModal([{ ...milk, tableFoodCode: 61 }]);

    fireEvent.click(screen.getByTestId('meal-review-edit-0'));

    expect(screen.getByText('details:Milk|100|Milk, fluid, partly skimmed, 2% M.F.')).toBeTruthy();
  });

  it('drops the food table entry from the row once its food is replaced', async () => {
    mockIngredientFromPickedFood.mockResolvedValue({
      ok: true,
      value: {
        row: { name: 'Rice', kcal: 200, protein: 4, carbs: 40, fat: 1, grams: 100, foodId: 'p1' },
      },
    });
    renderModal([{ ...milk, tableFoodCode: 61 }]);
    expect(within(screen.getByTestId('meal-review-edit-0')).getByText(/Milk, fluid/)).toBeTruthy();

    fireEvent.click(screen.getByTestId('meal-review-edit-0'));
    fireEvent.click(screen.getByText('apply-replace'));

    await waitFor(() =>
      expect(within(screen.getByTestId('meal-review-edit-0')).queryByText(/Milk, fluid/)).toBeNull()
    );
  });

  it('gives no food table credit for ordinary rows or a row with a stored food', async () => {
    renderModal([milk, { ...rice, tableFoodCode: 4501 }]);

    await screen.findByText('Breakfast');
    expect(screen.queryByText('foodSearch.credit.cnfTable')).toBeNull();
  });

  it('shows the meal and its ingredient count for several ingredients', () => {
    renderModal([
      { name: 'Rice', kcal: 120, protein: 3, carbs: 26, fat: 0, grams: 92 },
      { name: 'Milk', kcal: 60, protein: 3, carbs: 5, fat: 3, grams: 100 },
    ]);

    expect(screen.getByText('Breakfast')).toBeTruthy();
    expect(screen.getByText('meals.customMeal')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
    expect(screen.getAllByText('meals.logMeal')).toHaveLength(2);
    expect(mockGetLiveFoodsByIds).not.toHaveBeenCalled();
  });

  it('tags each row with its source', async () => {
    renderModal([rice, oats, { name: 'Milk', kcal: 80, protein: 3, carbs: 5, fat: 3, grams: 100 }]);

    expect(await screen.findByText('Saved Oats')).toBeTruthy();
    expect(screen.getByText(/food\.estimateReview\.yourFood/)).toBeTruthy();
    expect(screen.getByText(/food\.estimateReview\.savedEstimate/)).toBeTruthy();
    expect(screen.getByText(/food\.estimateReview\.estimate/)).toBeTruthy();
  });

  it('replaces the changed row with the picked food from its details', async () => {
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
        microsPer100g: { iron: 4.7 },
      },
    });
    const onLogMeal = jest.fn();
    renderModal([rice, oats, milk], onLogMeal);

    expect((await screen.findAllByText('Saved Oats')).length).toBeGreaterThan(0);
    await waitFor(() => expect(screen.getByTestId('card-kcal').textContent).toBe('260'));

    fireEvent.click(screen.getByTestId('meal-review-edit-1'));

    expect(screen.getByText('query:Oats')).toBeTruthy();

    fireEvent.click(screen.getByText('apply-replace'));

    await waitFor(() => expect(screen.getByTestId('card-kcal').textContent).toBe('400'));
    expect(mockLastReplacedDraft).toEqual(
      expect.objectContaining({ microsPer100g: { iron: 4.7 } })
    );
    expect(mockIngredientFromPickedFood).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Oats', foodId: 'f2', grams: 40 }),
      expect.objectContaining({ id: 'p1', name: 'Picked', source: 'local' })
    );

    fireEvent.click(screen.getByRole('button', { name: 'meals.logMeal' }));

    await waitFor(() => expect(onLogMeal).toHaveBeenCalledTimes(1));
    expect(totalGrams(onLogMeal.mock.calls[0][0].ingredients)).toBe(232);
    expect(onLogMeal).toHaveBeenCalledWith(
      expect.objectContaining({
        ingredients: [
          rice,
          expect.objectContaining({
            name: 'Oats',
            kcal: 200,
            protein: 9,
            carbs: 30,
            fat: 4,
            grams: 40,
            foodId: 'p1',
          }),
          milk,
        ],
      })
    );
  });

  it('replaces a single food from its row details', async () => {
    mockIngredientFromPickedFood.mockResolvedValue({
      ok: true,
      value: {
        row: {
          name: 'Rice',
          kcal: 200,
          protein: 4,
          carbs: 40,
          fat: 1,
          grams: 92,
          foodId: 'p1',
        },
      },
    });
    renderModal([{ name: 'Rice', kcal: 120, protein: 3, carbs: 26, fat: 0, grams: 92 }]);

    fireEvent.click(screen.getByTestId('meal-review-edit-0'));
    expect(screen.getByText('query:Rice')).toBeTruthy();

    fireEvent.click(screen.getByText('apply-replace'));

    await waitFor(() => expect(screen.getByTestId('card-kcal').textContent).toBe('200'));
  });

  it('keeps the list and reports the refusal when the picked food is per serving', async () => {
    mockIngredientFromPickedFood.mockResolvedValue({ ok: false, reason: 'perServing' });
    renderModal([rice, oats]);

    expect((await screen.findAllByText('Saved Oats')).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByTestId('meal-review-edit-0'));
    fireEvent.click(screen.getByText('apply-replace'));

    await waitFor(() =>
      expect(mockShowSnackbar).toHaveBeenCalledWith('error', 'food.estimateReview.perServing')
    );
    expect(screen.getByTestId('card-kcal').textContent).toBe('180');
    expect(screen.getByTestId('meal-review-edit-1')).toBeTruthy();
    expect(screen.getByText('Arborio Rice')).toBeTruthy();
  });

  it('labels a single AI-saved food as a saved estimate', async () => {
    renderModal([{ ...oats }]);

    expect(
      (await screen.findAllByText(/food\.estimateReview\.savedEstimate/)).length
    ).toBeGreaterThan(0);
    expect(
      within(screen.getByTestId('meal-review-edit-0')).getByText(
        /food\.estimateReview\.savedEstimate/
      )
    ).toBeTruthy();
  });

  it('opens the details of a row with the stored food name and the ingredient name as the search', async () => {
    renderModal([rice, oats, milk]);

    expect((await screen.findAllByText('Saved Oats')).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByTestId('meal-review-edit-0'));

    expect(screen.getByText(/^details:Arborio Rice\|92\|/)).toBeTruthy();
    expect(screen.getByText('query:Rice')).toBeTruthy();
  });

  it('logs a row edited in the details with its grams changed and reports no pick for an automatic match', async () => {
    const onLogMeal = jest.fn();
    renderModal([rice, oats, milk], onLogMeal);

    expect((await screen.findAllByText('Saved Oats')).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByTestId('meal-review-edit-0'));
    fireEvent.click(screen.getByText('apply-more'));
    fireEvent.click(screen.getByRole('button', { name: 'meals.logMeal' }));

    await waitFor(() => expect(onLogMeal).toHaveBeenCalledTimes(1));
    expect(onLogMeal.mock.calls[0][0].ingredients[0]).toEqual(
      expect.objectContaining({ name: 'Rice', foodId: 'f1', grams: 102 })
    );
    expect(onLogMeal.mock.calls[0][0].ingredients.slice(1)).toEqual([oats, milk]);
    expect(onLogMeal.mock.calls[0][0].changedRows ?? []).toEqual([]);
  });

  it('names an unnamed meal after the foods it shows, and submits that name', async () => {
    const onLogMeal = jest.fn();
    render(<LogMealModal onClose={jest.fn()} onSubmit={onLogMeal} ingredients={[rice, milk]} />);

    expect(await screen.findByText('Arborio Rice, Milk')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'meals.logMeal' }));

    await waitFor(() => expect(onLogMeal).toHaveBeenCalledTimes(1));
    expect(onLogMeal).toHaveBeenCalledWith(
      expect.objectContaining({ mealName: 'Arborio Rice, Milk' })
    );
  });

  it('keeps the name it was given for several foods', async () => {
    const onLogMeal = jest.fn();
    renderModal([rice, milk], onLogMeal);

    fireEvent.click(screen.getByRole('button', { name: 'meals.logMeal' }));

    await waitFor(() =>
      expect(onLogMeal).toHaveBeenCalledWith(expect.objectContaining({ mealName: 'Breakfast' }))
    );
  });

  it('removes a row from what is logged, and a lone food offers no removal', async () => {
    const onLogMeal = jest.fn();
    const view = renderModal([rice, oats, milk], onLogMeal);

    expect((await screen.findAllByText('Saved Oats')).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByTestId('meal-review-edit-1'));
    fireEvent.click(screen.getByText('remove-row'));
    fireEvent.click(screen.getByRole('button', { name: 'meals.logMeal' }));

    await waitFor(() => expect(onLogMeal).toHaveBeenCalledTimes(1));
    expect(onLogMeal.mock.calls[0][0].ingredients).toEqual([rice, milk]);
    view.unmount();

    renderModal([rice]);

    expect((await screen.findAllByText('Arborio Rice')).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByTestId('meal-review-edit-0'));

    expect(screen.getByText('last-row')).toBeTruthy();
  });

  it('persists single-food volume changes through onLogMeal and strips them when switched back to grams', async () => {
    mockGetLiveFoodsByIds.mockResolvedValue(
      new Map([['f1', { name: 'Arborio Rice', isAiGenerated: false, gramsPerMl: 0.85 }]])
    );
    const onLogMeal = jest.fn();
    renderModal(
      [
        {
          name: 'Rice',
          kcal: 100,
          protein: 2,
          carbs: 22,
          fat: 1,
          fiber: 1,
          grams: 100,
          foodId: 'f1',
        },
      ],
      onLogMeal
    );

    await waitFor(() =>
      expect(screen.getByTestId('food-amount-food-density').textContent).toBe('0.85')
    );
    expect(screen.getByTestId('food-amount-input').getAttribute('data-allow-volume')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'set-volume-cup' }));

    expect(screen.getByTestId('serving-size').textContent).toBe('200');
    expect(screen.getByTestId('food-amount-unit').textContent).toBe('cup');
    expect(screen.getByTestId('food-amount-entered').textContent).toBe('1');
    expect(screen.getByTestId('food-amount-density').textContent).toBe('0.8');
    expect(screen.getByTestId('card-kcal').textContent).toBe('200');

    fireEvent.click(screen.getByRole('button', { name: 'food.estimateReview.logFood' }));

    await waitFor(() => expect(onLogMeal).toHaveBeenCalledTimes(1));
    expect(totalGrams(onLogMeal.mock.calls[0][0].ingredients)).toBe(200);
    expect(onLogMeal).toHaveBeenCalledWith(
      expect.objectContaining({
        ingredients: [
          expect.objectContaining({
            name: 'Rice',
            foodId: 'f1',
            grams: 200,
            kcal: 200,
            protein: 4,
            carbs: 44,
            fat: 2,
            fiber: 2,
            volume: { enteredUnit: 'cup', enteredAmount: 1, gramsPerMl: 0.8 },
          }),
        ],
      })
    );

    fireEvent.click(screen.getByRole('button', { name: 'set-mass-150' }));
    expect(screen.getByTestId('food-amount-unit').textContent).toBe('mass');
    fireEvent.click(screen.getByRole('button', { name: 'food.estimateReview.logFood' }));

    await waitFor(() => expect(onLogMeal).toHaveBeenCalledTimes(2));
    const loggedIngredient = onLogMeal.mock.calls[1][0].ingredients[0];
    expect(loggedIngredient).toEqual({
      name: 'Rice',
      foodId: 'f1',
      grams: 150,
      kcal: 150,
      protein: 3,
      carbs: 33,
      fat: 1.5,
      fiber: 1.5,
    });
    expect(loggedIngredient.volume).toBeUndefined();
  });

  it('disables volume units when logging a multi-food meal', () => {
    renderModal([rice, oats]);

    expect(screen.getByTestId('food-amount-input').getAttribute('data-allow-volume')).toBe('false');
  });

  it('clears a single food to 0 without resurrecting old positive grams when editing the row', async () => {
    renderModal([rice]);

    expect((await screen.findAllByText('Arborio Rice')).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: 'set-mass-0' }));

    expect(screen.getByTestId('serving-size').textContent).toBe('0');
    expect(screen.getByTestId('card-kcal').textContent).toBe('0');
    expect(screen.getByRole('button', { name: 'food.estimateReview.logFood' })).toHaveProperty(
      'disabled',
      true
    );

    fireEvent.click(screen.getByTestId('meal-review-edit-0'));

    expect(screen.getByText(/^details:Arborio Rice\|0\|/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'apply-same' }));

    expect(screen.getByTestId('serving-size').textContent).toBe('0');
    expect(screen.getByTestId('card-kcal').textContent).toBe('0');
    expect(screen.getByRole('button', { name: 'food.estimateReview.logFood' })).toHaveProperty(
      'disabled',
      true
    );
  });

  it('restores scaled nutrition when typing a positive amount after clearing a single food to 0', async () => {
    renderModal([rice]);

    expect((await screen.findAllByText('Arborio Rice')).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: 'set-mass-0' }));
    expect(screen.getByTestId('card-kcal').textContent).toBe('0');

    fireEvent.click(screen.getByRole('button', { name: 'set-mass-150' }));
    expect(screen.getByTestId('serving-size').textContent).toBe('150');
    expect(screen.getByTestId('card-kcal').textContent).toBe(String(Math.round((120 * 150) / 92)));
  });

  describe('reporting a changed food', () => {
    const picked = { name: 'Oats', kcal: 200, protein: 9, carbs: 30, fat: 4, grams: 40 };
    const log = () => fireEvent.click(screen.getByRole('button', { name: 'meals.logMeal' }));

    const pickForOats = async () => {
      expect((await screen.findAllByText('Saved Oats')).length).toBeGreaterThan(0);
      fireEvent.click(screen.getByTestId('meal-review-edit-1'));
      fireEvent.click(screen.getByText('apply-replace'));
    };

    it('submits the picked rows, and only those, and saves nothing itself', async () => {
      mockIngredientFromPickedFood.mockResolvedValue({
        ok: true,
        value: { row: { ...picked, foodId: 'p1' } },
      });
      const onLogMeal = jest.fn();
      const onClose = jest.fn();
      renderModal([rice, oats, milk], onLogMeal, onClose);
      await pickForOats();
      await waitFor(() => expect(screen.getByTestId('card-kcal').textContent).toBe('400'));

      log();

      await waitFor(() => expect(onClose).toHaveBeenCalled());
      expect(onLogMeal).toHaveBeenCalledWith(expect.objectContaining({ changedRows: [1] }));
      expect(mockRemember).not.toHaveBeenCalled();
    });

    it('reports no change for automatic matches', async () => {
      const onLogMeal = jest.fn();
      renderModal([rice, oats, milk], onLogMeal);

      log();

      await waitFor(() => expect(onLogMeal).toHaveBeenCalledTimes(1));
      expect(onLogMeal.mock.calls[0][0].changedRows).toBeUndefined();
    });

    it('reports no change for a refused pick', async () => {
      mockIngredientFromPickedFood.mockResolvedValue({ ok: false, reason: 'perServing' });
      const onLogMeal = jest.fn();
      renderModal([rice, oats, milk], onLogMeal);
      await pickForOats();
      await waitFor(() => expect(mockShowSnackbar).toHaveBeenCalled());

      log();

      await waitFor(() => expect(onLogMeal).toHaveBeenCalledTimes(1));
      expect(onLogMeal.mock.calls[0][0].changedRows).toBeUndefined();
    });

    it('stays open when logging fails', async () => {
      const failure = new Error('disk full');
      const onClose = jest.fn();
      renderModal([rice, oats, milk], jest.fn().mockRejectedValue(failure), onClose);

      log();

      await waitFor(() =>
        expect(mockHandleError).toHaveBeenCalledWith(failure, 'LogMealModal.logMeal', {
          snackbarMessage: 'food.externalLog.review.logError',
        })
      );
      expect(onClose).not.toHaveBeenCalled();
    });
  });

  describe('dishes and saved meals', () => {
    const pizza = {
      name: 'Pizza',
      kcal: 300,
      protein: 12,
      carbs: 36,
      fat: 12,
      grams: 200,
      item: { index: 0, name: 'Pizza', said: false },
    };
    const salad = {
      name: 'Salad',
      kcal: 50,
      protein: 2,
      carbs: 6,
      fat: 1,
      grams: 100,
      item: { index: 1, name: 'Salad', said: false },
    };
    const cheese = {
      name: 'Cheese',
      kcal: 100,
      protein: 7,
      carbs: 1,
      fat: 8,
      grams: 50,
      item: { index: 0, name: 'Pizza', said: false },
    };

    const amountInputs = () => screen.getAllByLabelText('food.estimateReview.amountOf');
    const changeButtons = () =>
      screen.getAllByRole('button', { name: 'food.estimateReview.change' });
    const log = () => fireEvent.click(screen.getByRole('button', { name: 'meals.logMeal' }));

    it('gives a multi-food dish its own amount and change button, and a lone food neither', () => {
      renderModal([pizza, cheese, salad]);

      expect(amountInputs()).toHaveLength(1);
      expect(changeButtons()).toHaveLength(1);
      expect(screen.getByTestId('meal-review-edit-2')).toBeTruthy();
      expect(screen.queryByTestId('serving-size')).toBeNull();
    });

    it('logs a dish scaled to the grams typed for it, with the total as the portion', async () => {
      const onLogMeal = jest.fn();
      renderModal([pizza, cheese, salad], onLogMeal);

      fireEvent.change(amountInputs()[0], { target: { value: '100' } });
      log();

      await waitFor(() => expect(onLogMeal).toHaveBeenCalledTimes(1));
      expect(totalGrams(onLogMeal.mock.calls[0][0].ingredients)).toBe(200);
      expect(
        onLogMeal.mock.calls[0][0].ingredients.map((row: { grams: number }) => row.grams)
      ).toEqual([80, 20, 100]);
      expect(onLogMeal.mock.calls[0][0].ingredients[2]).toBe(salad);
    });

    it('shows a single saved meal as your meal and logs it as a meal', () => {
      renderModal([
        {
          name: 'Pizza night',
          kcal: 600,
          protein: 24,
          carbs: 70,
          fat: 24,
          grams: 400,
          mealId: 'm1',
        },
      ]);

      expect(screen.getByText('food.estimateReview.yourMeal')).toBeTruthy();
      expect(screen.getByRole('button', { name: 'meals.logMeal' })).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'food.estimateReview.logFood' })).toBeNull();
    });

    it('offers saved meals for a whole dish, replaces its rows with the meal picked and reports it', async () => {
      mockSavedRow.mockResolvedValue({
        name: 'Pizza night',
        kcal: 550,
        protein: 20,
        carbs: 60,
        fat: 22,
        fiber: 3,
        grams: 250,
        mealId: 'm9',
        item: { index: 0, name: 'Pizza', said: false },
      });
      const onLogMeal = jest.fn();
      renderModal([pizza, cheese, salad], onLogMeal);

      fireEvent.click(changeButtons()[0]);
      fireEvent.click(screen.getByRole('button', { name: 'pickMeal' }));

      await waitFor(() => expect(screen.getByText('Pizza night')).toBeTruthy());
      expect(mockSavedRow).toHaveBeenCalledWith({ kind: 'meal', id: 'm9' }, undefined, {
        index: 0,
        name: 'Pizza',
        said: false,
      });

      log();

      await waitFor(() => expect(onLogMeal).toHaveBeenCalledTimes(1));
      expect(onLogMeal.mock.calls[0][0].ingredients).toEqual([
        expect.objectContaining({ mealId: 'm9', name: 'Pizza night' }),
        salad,
      ]);
      expect(onLogMeal.mock.calls[0][0].changedRows).toEqual([0]);
    });

    it('offers no saved meals for one food of a dish', () => {
      renderModal([pizza, cheese, salad]);

      fireEvent.click(screen.getByTestId('meal-review-edit-1'));

      expect(screen.getByText('no-meals')).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'pickMeal' })).toBeNull();
    });
  });
});
