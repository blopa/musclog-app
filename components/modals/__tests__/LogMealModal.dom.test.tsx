import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

import { LogMealModal } from '@/components/modals/LogMealModal';
import { ingredientFromPickedFood } from '@/services/pickedFoodIngredient';
import { darkTheme as mockDarkTheme } from '@/theme';
import { handleError } from '@/utils/handleError';

const mockGetLiveFoodsByIds = jest.fn();
jest.mock('@/database/services/FoodService', () => ({
  FoodService: { getLiveFoodsByIds: (...args: unknown[]) => mockGetLiveFoodsByIds(...args) },
}));
jest.mock('@/services/pickedFoodIngredient', () => ({
  ingredientFromPickedFood: jest.fn(),
  REFUSED_PICKS: {
    perServing: 'food.estimateReview.perServing',
    noNutrition: 'food.estimateReview.noNutrition',
    mealUnusable: 'food.estimateReview.mealUnusable',
  },
}));
const mockRemember = jest.fn();
jest.mock('@/database/services/FoodAliasService', () => ({
  FoodAliasService: { remember: (...args: unknown[]) => mockRemember(...args) },
}));
const mockShowSnackbar = jest.fn();
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: mockShowSnackbar }),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/database/queryByIds', () => ({
  fetchByIds: jest.fn(async () => []),
  fetchMapByIds: jest.fn(async () => new Map()),
}));
jest.mock('@/hooks/useFoodMass', () => ({
  useFoodMass: () => ({
    formatMass: (grams: number) => `${grams}g`,
    toDisplay: (grams: number) => grams,
    fromDisplay: (value: number) => value,
    unitLabel: 'g',
    fractionDigits: 0,
  }),
}));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({ formatEnergyWithUnit: (kcal: number) => `${kcal} kcal` }),
}));
jest.mock('@/components/modals/DraftIngredientDetailsModal', () => ({
  DraftIngredientDetailsModal: (props: {
    initial: { name: string; grams: number; sourceLabel: string };
    searchQuery?: string;
    onApply: (draft: unknown) => void;
    onClose: () => void;
    onRemove?: () => void;
    onReplace: (draft: unknown, pick: unknown) => Promise<unknown>;
    onReplaceMeal?: (draft: unknown, meal: unknown) => Promise<unknown>;
  }) => (
    <div data-testid="details-modal">
      <span>
        details:{props.initial.name}|{props.initial.grams}|{props.initial.sourceLabel}
      </span>
      <span>query:{props.searchQuery}</span>
      <button onClick={() => props.onApply({ ...props.initial, grams: props.initial.grams + 10 })}>
        apply-more
      </button>
      <button
        onClick={async () => {
          const next = await props.onReplace(props.initial, {
            id: 'p1',
            name: 'Picked',
            source: 'local',
          });
          if (next) {
            props.onApply(next);
          }
        }}
      >
        apply-replace
      </button>
      {props.onReplaceMeal ? (
        <button
          onClick={async () => {
            const next = await props.onReplaceMeal?.(props.initial, {
              id: 'm9',
              name: 'Pizza night',
            });
            if (next) {
              props.onApply(next);
            }
          }}
        >
          apply-replace-meal
        </button>
      ) : (
        <span>no-meals</span>
      )}
      {props.onRemove ? (
        <button onClick={props.onRemove}>remove-row</button>
      ) : (
        <span>last-row</span>
      )}
      <button onClick={props.onClose}>close-details</button>
    </div>
  ),
}));
jest.mock('@/components/nutrition/IngredientReviewCard', () => ({
  IngredientReviewCard: ({
    title,
    trailing,
    children,
  }: {
    title?: string;
    trailing?: React.ReactNode;
    children: React.ReactNode;
  }) => (
    <section>
      {title ? <h3>{title}</h3> : null}
      {trailing}
      {children}
    </section>
  ),
}));
jest.mock('@/components/theme/ChevronIndicator', () => ({ ChevronIndicator: () => null }));
jest.mock('@/components/modals/FoodSearchModal', () => ({
  FoodSearchModal: ({
    initialQuery,
    onFoodPicked,
    onMealPicked,
  }: {
    initialQuery: string;
    onFoodPicked: (food: unknown) => void;
    onMealPicked?: (meal: unknown) => void;
  }) => (
    <div>
      <span>search:{initialQuery}</span>
      <button onClick={() => onFoodPicked({ id: 'p1', name: 'Picked', source: 'local' })}>
        pick
      </button>
      {onMealPicked ? (
        <button onClick={() => onMealPicked({ id: 'm9', name: 'Pizza night' })}>pickMeal</button>
      ) : (
        <span>no-meals</span>
      )}
    </div>
  ),
}));
const mockSavedRow = jest.fn();
jest.mock('@/services/savedItemMatch', () => ({
  savedRow: (...args: unknown[]) => mockSavedRow(...args),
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
    i18n: { resolvedLanguage: 'en-US', language: 'en-US' },
  }),
}));
// Load the theme during suite setup, not during the first test's timed render.
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => mockDarkTheme }));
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
jest.mock('@/components/modals/DiscardChangesModal', () => ({
  DiscardChangesModal: ({ visible, onConfirm }: { visible: boolean; onConfirm: () => void }) =>
    visible ? <button onClick={onConfirm}>confirm-discard</button> : null,
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    visible,
    title,
    onClose,
    children,
    footer,
  }: {
    visible: boolean;
    title: string;
    onClose: () => void;
    children: React.ReactNode;
    footer: React.ReactNode;
  }) =>
    visible ? (
      <div>
        <button onClick={onClose}>close-modal</button>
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
jest.mock('@/components/nutrition/FoodAmountInput', () => ({
  FoodAmountInput: ({
    value,
    onChange,
    allowVolume,
    foodGramsPerMl,
  }: {
    value: import('@/utils/foodAmountEntry').FoodAmountValue;
    onChange: (next: import('@/utils/foodAmountEntry').FoodAmountValue) => void;
    allowVolume?: boolean;
    foodGramsPerMl?: number | null;
  }) => (
    <div data-testid="food-amount-input" data-allow-volume={String(Boolean(allowVolume))}>
      <span data-testid="serving-size">{value.amount}</span>
      <span data-testid="food-amount-unit">{value.enteredUnit ?? 'mass'}</span>
      <span data-testid="food-amount-entered">{value.enteredAmount ?? ''}</span>
      <span data-testid="food-amount-density">{value.gramsPerMl ?? ''}</span>
      <span data-testid="food-amount-food-density">{foodGramsPerMl ?? ''}</span>
      <button
        type="button"
        onClick={() =>
          onChange({
            amount: 200,
            enteredUnit: 'cup',
            enteredAmount: 1,
            gramsPerMl: 0.8,
          })
        }
      >
        set-volume-cup
      </button>
      <button type="button" onClick={() => onChange({ amount: 150 })}>
        set-mass-150
      </button>
    </div>
  ),
}));
jest.mock('@/components/ScrollableChipRow', () => ({
  ScrollableChipRow: () => null,
}));
jest.mock('@/components/modals/DatePickerInput', () => ({
  DatePickerInput: () => <div data-testid="date-picker-input" />,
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
const totalGrams = (rows: readonly { grams: number }[]) =>
  rows.reduce((total, row) => total + row.grams, 0);

function renderModal(
  ingredients: Parameters<typeof LogMealModal>[0]['ingredients'],
  onLogMeal = jest.fn(),
  onClose = jest.fn()
) {
  return render(
    <LogMealModal
      visible
      onClose={onClose}
      onSubmit={onLogMeal}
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
        onSubmit={onLogMeal}
        meal={meal}
        ingredients={[rice]}
        edit={{ ingredients: [oats], changedRows: [0], portionGrams: 80 }}
        onEdit={jest.fn()}
      />
    );

    expect((await screen.findAllByText('Saved Oats')).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'food.estimateReview.logFood' }));

    await waitFor(() =>
      expect(onLogMeal).toHaveBeenCalledWith(
        expect.objectContaining({
          ingredients: [expect.objectContaining({ name: 'Oats', foodId: 'f2', grams: 80 })],
        })
      )
    );
    expect(mockRemember).toHaveBeenCalledWith([{ name: 'Oats', foodId: 'f2' }]);
  });

  it('shows the stored food name for a single ingredient with a foodId', async () => {
    renderModal([rice]);

    expect((await screen.findAllByText('Arborio Rice')).length).toBeGreaterThan(0);
    expect(screen.getByText('food.estimateReview.fromDatabase')).toBeTruthy();
    expect(screen.getByText('none')).toBeTruthy();
    expect(screen.getAllByText('food.estimateReview.logFood')).toHaveLength(2);
    expect(mockGetLiveFoodsByIds).toHaveBeenCalledWith(['f1']);
  });

  it('shows the ingredient name for a single new food without a foodId', async () => {
    renderModal([{ name: 'Rice', kcal: 120, protein: 3, carbs: 26, fat: 0, grams: 92 }]);

    expect(within(screen.getByTestId('meal-review-edit-0')).getByText('Rice')).toBeTruthy();
    expect(screen.getByText('food.estimateReview.newFood')).toBeTruthy();
    expect(screen.getByText('none')).toBeTruthy();
    expect(mockGetLiveFoodsByIds).not.toHaveBeenCalled();
  });

  it('shows no source label when the stored food is missing', async () => {
    mockGetLiveFoodsByIds.mockResolvedValue(new Map());

    renderModal([rice]);

    await waitFor(() => expect(mockGetLiveFoodsByIds).toHaveBeenCalledWith(['f1']));
    expect(within(screen.getByTestId('meal-review-edit-0')).getByText('Rice')).toBeTruthy();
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

  it('replaces the changed row with the picked food from its details', async () => {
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

    expect((await screen.findAllByText('Saved Oats')).length).toBeGreaterThan(0);
    await waitFor(() => expect(screen.getByTestId('card-kcal').textContent).toBe('260'));

    fireEvent.click(screen.getByTestId('meal-review-edit-1'));

    expect(screen.getByText('query:Oats')).toBeTruthy();

    fireEvent.click(screen.getByText('apply-replace'));

    await waitFor(() => expect(screen.getByTestId('card-kcal').textContent).toBe('400'));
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

  it('logs a row edited in the details with its grams changed and remembers nothing for an automatic match', async () => {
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
    expect(mockRemember).not.toHaveBeenCalled();
  });

  it('names the meal with the nameMeal prop and submits that name', async () => {
    const banana = { name: 'Banana', kcal: 90, protein: 1, carbs: 23, fat: 0, grams: 120 };
    const onLogMeal = jest.fn();
    render(
      <LogMealModal
        visible
        onClose={jest.fn()}
        onSubmit={onLogMeal}
        meal={meal}
        ingredients={[milk, banana]}
        nameMeal={(foods) => foods.map((food) => food.name).join(' + ')}
      />
    );

    expect((await screen.findAllByText('Milk + Banana')).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'meals.logMeal' }));

    await waitFor(() => expect(onLogMeal).toHaveBeenCalledTimes(1));
    expect(onLogMeal).toHaveBeenCalledWith(expect.objectContaining({ mealName: 'Milk + Banana' }));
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

  describe('remembering a changed food', () => {
    const picked = { name: 'Oats', kcal: 200, protein: 9, carbs: 30, fat: 4, grams: 40 };

    const changeOats = async () => {
      expect((await screen.findAllByText('Saved Oats')).length).toBeGreaterThan(0);
      fireEvent.click(screen.getByTestId('meal-review-edit-1'));
      fireEvent.click(screen.getByText('apply-replace'));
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
      expect((await screen.findAllByText('Saved Oats')).length).toBeGreaterThan(0);
      fireEvent.click(screen.getByTestId('meal-review-edit-1'));
      fireEvent.click(screen.getByText('apply-replace'));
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

    it('offers saved meals for a whole dish, replaces its rows with the meal picked and remembers it', async () => {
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
      await waitFor(() =>
        expect(mockRemember).toHaveBeenCalledWith([{ name: 'Pizza', mealId: 'm9' }])
      );
    });

    it('offers no saved meals for one food of a dish', () => {
      renderModal([pizza, cheese, salad]);

      fireEvent.click(screen.getByTestId('meal-review-edit-1'));

      expect(screen.getByText('no-meals')).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'pickMeal' })).toBeNull();
    });
  });

  describe('in draft mode', () => {
    const lunchtime = new Date(2026, 10, 7, 12, 30);

    const renderDraft = (ingredients = [rice, oats]) => {
      const onApply = jest.fn();
      const onClose = jest.fn();
      render(
        <LogMealModal
          visible
          mode="draft"
          onClose={onClose}
          onSubmit={onApply}
          meal={meal}
          ingredients={ingredients}
          initialMealType="lunch"
          initialTime={lunchtime}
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
      const { onApply } = renderDraft();

      expect((await screen.findAllByText('Saved Oats')).length).toBeGreaterThan(0);
      fireEvent.click(screen.getByTestId('meal-review-edit-1'));
      fireEvent.click(screen.getByText('apply-replace'));
      await waitFor(() => expect(screen.getByTestId('card-kcal').textContent).toBe('320'));
      fireEvent.click(screen.getByRole('button', { name: 'food.dayReview.done' }));

      expect(onApply).toHaveBeenCalledWith(expect.objectContaining({ changedRows: [1] }));
      expect(mockRemember).not.toHaveBeenCalled();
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
});
