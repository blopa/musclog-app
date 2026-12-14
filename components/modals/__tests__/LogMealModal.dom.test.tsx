import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

import { LogMealModal } from '@/components/modals/LogMealModal';
import { ingredientFromPickedFood } from '@/services/pickedFoodIngredient';
import { handleError } from '@/utils/handleError';

const mockGetLiveFoodsByIds = jest.fn();
jest.mock('@/database/services/FoodService', () => ({
  FoodService: { getLiveFoodsByIds: (...args: unknown[]) => mockGetLiveFoodsByIds(...args) },
}));
jest.mock('@/services/pickedFoodIngredient', () => ({ ingredientFromPickedFood: jest.fn() }));
const mockRemember = jest.fn();
jest.mock('@/database/services/FoodAliasService', () => ({
  FoodAliasService: { remember: (...args: unknown[]) => mockRemember(...args) },
}));
const mockShowSnackbar = jest.fn();
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: mockShowSnackbar }),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/hooks/useFoodMass', () => ({
  useFoodMass: () => ({ formatMass: (grams: number) => `${grams}g` }),
}));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({ formatEnergyWithUnit: (kcal: number) => `${kcal} kcal` }),
}));
jest.mock('@/components/modals/FoodSearchModal', () => ({
  FoodSearchModal: ({
    initialQuery,
    onFoodPicked,
  }: {
    initialQuery: string;
    onFoodPicked: (food: unknown) => void;
  }) => (
    <div>
      <span>search:{initialQuery}</span>
      <button onClick={() => onFoodPicked({ id: 'p1', name: 'Picked', source: 'local' })}>
        pick
      </button>
    </div>
  ),
}));
jest.mock('@/components/theme/TextButton', () => ({
  TextButton: ({
    label,
    onPress,
    disabled,
  }: {
    label: string;
    onPress: () => void;
    disabled?: boolean;
  }) => (
    <button disabled={disabled} onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('@/lang/lang', () => ({ __esModule: true, default: { t: (key: string) => key } }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, values?: { first: string; second: string }) =>
      key === 'common.joinDot' && values ? `${values.first} · ${values.second}` : key,
  }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ intuitiveEatingMode: false }),
}));
jest.mock('@/utils/flushLoadingPaint', () => ({
  flushLoadingPaint: jest.fn(() => Promise.resolve()),
}));
jest.mock('@/components/ai/AiOutputNotice', () => ({ AiOutputNotice: () => null }));
jest.mock('@/components/cards/FoodNutritionSectionCard', () => ({
  FoodNutritionSectionCard: ({
    food,
    ingredients,
  }: {
    food: { name: string; category: string; calories: number };
    ingredients?: unknown[];
  }) => (
    <div>
      <span>{food.name}</span>
      <span>{food.category}</span>
      <span data-testid="card-kcal">{Math.round(food.calories)}</span>
      <span>{ingredients ? ingredients.length : 'none'}</span>
    </div>
  ),
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    visible,
    title,
    children,
    footer,
  }: {
    visible: boolean;
    title: string;
    children: React.ReactNode;
    footer: React.ReactNode;
  }) =>
    visible ? (
      <div>
        <h2>{title}</h2>
        {children}
        {footer}
      </div>
    ) : null,
}));
jest.mock('@/components/theme/Button', () => ({
  Button: ({
    label,
    onPress,
    disabled,
  }: {
    label: string;
    onPress: () => void;
    disabled?: boolean;
  }) => (
    <button disabled={disabled} onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('@/components/ServingSizeSelector', () => ({
  ServingSizeSelector: () => null,
}));
jest.mock('@/components/FilterTabs', () => ({
  FilterTabs: () => null,
}));
jest.mock('@/components/modals/DatePickerInput', () => ({
  DatePickerInput: () => null,
}));
jest.mock('@/components/modals/DatePickerModal', () => ({
  DatePickerModal: () => null,
}));
jest.mock('@/components/modals/TimePickerInput', () => ({
  TimePickerInput: () => null,
}));
jest.mock('@/components/modals/TimePickerModal', () => ({
  TimePickerModal: () => null,
}));

const mockIngredientFromPickedFood = jest.mocked(ingredientFromPickedFood);

const meal = {
  name: 'Breakfast',
  type: 'Custom meal',
  calories: 120,
  protein: 3,
  carbs: 26,
  fat: 0,
  grams: 92,
};

const rice = { name: 'Rice', kcal: 120, protein: 3, carbs: 26, fat: 0, grams: 92, foodId: 'f1' };
const oats = { name: 'Oats', kcal: 60, protein: 3, carbs: 5, fat: 3, grams: 40, foodId: 'f2' };
const milk = { name: 'Milk', kcal: 80, protein: 3, carbs: 5, fat: 3, grams: 100 };

function renderModal(
  ingredients: Parameters<typeof LogMealModal>[0]['ingredients'],
  onLogMeal = jest.fn(),
  onClose = jest.fn()
) {
  return render(
    <LogMealModal
      visible
      onClose={onClose}
      onLogMeal={onLogMeal}
      meal={meal}
      ingredients={ingredients}
    />
  );
}

describe('LogMealModal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetLiveFoodsByIds.mockReset();
    mockRemember.mockReset();
    mockRemember.mockResolvedValue(undefined);
    mockGetLiveFoodsByIds.mockImplementation(async (ids: string[]) => {
      const stored: Record<string, { name: string; isAiGenerated: boolean }> = {
        f1: { name: 'Arborio Rice', isAiGenerated: false },
        f2: { name: 'Saved Oats', isAiGenerated: true },
      };

      return new Map(ids.flatMap((id) => (stored[id] ? [[id, stored[id]] as const] : [])));
    });
  });

  it('shows and logs the edits its owner holds', async () => {
    const onLogMeal = jest.fn();
    render(
      <LogMealModal
        visible
        onClose={jest.fn()}
        onLogMeal={onLogMeal}
        meal={meal}
        ingredients={[rice]}
        edit={{ ingredients: [oats], changedRows: [0], portionGrams: 80 }}
        onEdit={jest.fn()}
      />
    );

    expect(await screen.findByText('Saved Oats')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'food.estimateReview.logFood' }));

    await waitFor(() =>
      expect(onLogMeal).toHaveBeenCalledWith(
        expect.objectContaining({ portionGrams: 80, ingredients: [oats] })
      )
    );
    expect(mockRemember).toHaveBeenCalledWith([{ name: 'Oats', foodId: 'f2' }]);
  });

  it('shows the stored food name for a single ingredient with a foodId', async () => {
    renderModal([rice]);

    expect(await screen.findByText('Arborio Rice')).toBeTruthy();
    expect(screen.getByText('food.estimateReview.fromDatabase')).toBeTruthy();
    expect(screen.getByText('none')).toBeTruthy();
    expect(screen.getAllByText('food.estimateReview.logFood')).toHaveLength(2);
    expect(mockGetLiveFoodsByIds).toHaveBeenCalledWith(['f1']);
  });

  it('shows the ingredient name for a single new food without a foodId', async () => {
    renderModal([{ name: 'Rice', kcal: 120, protein: 3, carbs: 26, fat: 0, grams: 92 }]);

    expect(screen.getByText('Rice')).toBeTruthy();
    expect(screen.getByText('food.estimateReview.newFood')).toBeTruthy();
    expect(screen.getByText('none')).toBeTruthy();
    expect(mockGetLiveFoodsByIds).not.toHaveBeenCalled();
  });

  it('shows no source label when the stored food is missing', async () => {
    mockGetLiveFoodsByIds.mockResolvedValue(new Map());

    renderModal([rice]);

    await waitFor(() => expect(mockGetLiveFoodsByIds).toHaveBeenCalledWith(['f1']));
    expect(screen.getByText('Rice')).toBeTruthy();
    expect(screen.queryByText('food.estimateReview.fromDatabase')).toBeNull();
    expect(screen.queryByText('food.estimateReview.savedEstimate')).toBeNull();
    expect(screen.queryByText('food.estimateReview.newFood')).toBeNull();
  });

  it('shows the meal and its ingredient count for several ingredients', () => {
    renderModal([
      { name: 'Rice', kcal: 120, protein: 3, carbs: 26, fat: 0, grams: 92 },
      { name: 'Milk', kcal: 60, protein: 3, carbs: 5, fat: 3, grams: 100 },
    ]);

    expect(screen.getByText('Breakfast')).toBeTruthy();
    expect(screen.getByText('Custom meal')).toBeTruthy();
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

  it('opens the search with the original name of the changed row and replaces it with the picked food', async () => {
    mockIngredientFromPickedFood.mockResolvedValue({
      ok: true,
      ingredient: {
        name: 'Oats',
        kcal: 200,
        protein: 9,
        carbs: 30,
        fat: 4,
        grams: 40,
        foodId: 'p1',
      },
    });
    const onLogMeal = jest.fn();
    renderModal([rice, oats, milk], onLogMeal);

    expect(await screen.findByText('Saved Oats')).toBeTruthy();
    await waitFor(() => expect(screen.getByTestId('card-kcal').textContent).toBe('260'));

    fireEvent.click(screen.getAllByText('food.estimateReview.change')[1]);

    expect(screen.getByText('search:Oats')).toBeTruthy();

    fireEvent.click(screen.getByText('pick'));

    await waitFor(() => expect(screen.getByTestId('card-kcal').textContent).toBe('400'));
    expect(mockIngredientFromPickedFood).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Oats', foodId: 'f2', grams: 40 }),
      expect.objectContaining({ id: 'p1', name: 'Picked', source: 'local' })
    );

    fireEvent.click(screen.getByRole('button', { name: 'meals.logMeal' }));

    await waitFor(() => expect(onLogMeal).toHaveBeenCalledTimes(1));
    expect(onLogMeal).toHaveBeenCalledWith(
      expect.objectContaining({
        portionGrams: 92,
        ingredients: [
          rice,
          { name: 'Oats', kcal: 200, protein: 9, carbs: 30, fat: 4, grams: 40, foodId: 'p1' },
          milk,
        ],
      })
    );
  });

  it('replaces a single food from the change button', async () => {
    mockIngredientFromPickedFood.mockResolvedValue({
      ok: true,
      ingredient: {
        name: 'Rice',
        kcal: 200,
        protein: 4,
        carbs: 40,
        fat: 1,
        grams: 92,
        foodId: 'p1',
      },
    });
    renderModal([{ name: 'Rice', kcal: 120, protein: 3, carbs: 26, fat: 0, grams: 92 }]);

    fireEvent.click(screen.getByText('food.estimateReview.changeSingle'));
    expect(screen.getByText('search:Rice')).toBeTruthy();

    fireEvent.click(screen.getByText('pick'));

    await waitFor(() => expect(screen.getByTestId('card-kcal').textContent).toBe('200'));
  });

  it('keeps the list and reports the refusal when the picked food is per serving', async () => {
    mockIngredientFromPickedFood.mockResolvedValue({ ok: false, reason: 'perServing' });
    renderModal([rice, oats]);

    expect(await screen.findByText('Saved Oats')).toBeTruthy();
    fireEvent.click(screen.getAllByText('food.estimateReview.change')[0]);
    fireEvent.click(screen.getByText('pick'));

    await waitFor(() =>
      expect(mockShowSnackbar).toHaveBeenCalledWith('error', 'food.estimateReview.perServing')
    );
    expect(screen.getByTestId('card-kcal').textContent).toBe('180');
    expect(screen.getByText('Saved Oats')).toBeTruthy();
    expect(screen.getByText('Arborio Rice')).toBeTruthy();
  });

  it('labels a single AI-saved food as a saved estimate', async () => {
    renderModal([{ ...oats }]);

    expect(await screen.findByText('food.estimateReview.savedEstimate')).toBeTruthy();
    const card = screen.getByText('Saved Oats').parentElement;
    expect(card && within(card).getByText('food.estimateReview.savedEstimate')).toBeTruthy();
  });

  describe('remembering a changed food', () => {
    const picked = { name: 'Oats', kcal: 200, protein: 9, carbs: 30, fat: 4, grams: 40 };

    const changeOats = async () => {
      expect(await screen.findByText('Saved Oats')).toBeTruthy();
      fireEvent.click(screen.getAllByText('food.estimateReview.change')[1]);
      fireEvent.click(screen.getByText('pick'));
      await waitFor(() => expect(screen.getByTestId('card-kcal').textContent).toBe('400'));
    };

    const log = () => fireEvent.click(screen.getByRole('button', { name: 'meals.logMeal' }));

    beforeEach(() => {
      mockIngredientFromPickedFood.mockResolvedValue({
        ok: true,
        ingredient: { ...picked, foodId: 'p1' },
      });
    });

    it('saves the picked rows, and only those, after the meal is logged', async () => {
      let finishLogging: () => void = () => {};
      const onLogMeal = jest.fn(
        () =>
          new Promise<void>((resolve) => {
            finishLogging = resolve;
          })
      );
      renderModal([rice, oats, milk], onLogMeal);
      await changeOats();

      log();

      await waitFor(() => expect(onLogMeal).toHaveBeenCalledTimes(1));
      expect(mockRemember).not.toHaveBeenCalled();

      finishLogging();

      await waitFor(() =>
        expect(mockRemember).toHaveBeenCalledWith([{ name: 'Oats', foodId: 'p1' }])
      );
      expect(mockRemember).toHaveBeenCalledTimes(1);
    });

    it('saves nothing for a review that is closed without logging', async () => {
      const view = renderModal([rice, oats, milk]);
      await changeOats();

      view.unmount();

      expect(mockRemember).not.toHaveBeenCalled();
    });

    it('never saves an automatic match', async () => {
      const onClose = jest.fn();
      renderModal([rice, oats, milk], jest.fn(), onClose);

      log();

      await waitFor(() => expect(onClose).toHaveBeenCalled());
      expect(mockRemember).not.toHaveBeenCalled();
    });

    it('saves nothing for a refused pick', async () => {
      mockIngredientFromPickedFood.mockResolvedValue({ ok: false, reason: 'perServing' });
      const onClose = jest.fn();
      renderModal([rice, oats, milk], jest.fn(), onClose);
      expect(await screen.findByText('Saved Oats')).toBeTruthy();
      fireEvent.click(screen.getAllByText('food.estimateReview.change')[1]);
      fireEvent.click(screen.getByText('pick'));
      await waitFor(() => expect(mockShowSnackbar).toHaveBeenCalled());

      log();

      await waitFor(() => expect(onClose).toHaveBeenCalled());
      expect(mockRemember).not.toHaveBeenCalled();
    });

    it('saves nothing when logging fails', async () => {
      const error = jest.spyOn(console, 'error').mockImplementation(() => {});
      renderModal([rice, oats, milk], jest.fn().mockRejectedValue(new Error('disk full')));
      await changeOats();

      log();

      await waitFor(() => expect(error).toHaveBeenCalled());
      expect(mockRemember).not.toHaveBeenCalled();
      error.mockRestore();
    });

    it('still closes, and reports it, when saving the pick fails', async () => {
      const failure = new Error('database is closed');
      mockRemember.mockRejectedValue(failure);
      const onClose = jest.fn();
      renderModal([rice, oats, milk], jest.fn(), onClose);
      await changeOats();

      log();

      await waitFor(() => expect(onClose).toHaveBeenCalled());
      await waitFor(() =>
        expect(handleError).toHaveBeenCalledWith(failure, 'useMealReviewFoods.rememberChanged', {
          showSnackbar: false,
        })
      );
    });
  });
});
