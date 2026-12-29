import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { MealShareReview } from '@/components/optical/MealShareReview';
import type { MealShareEnvelope } from '@/utils/share/shareEnvelope';

const mockShow = jest.fn();
const mockIngredientFromPickedFood = jest.fn();
const mockHandleError = jest.fn();
let mockDraft: Record<string, unknown> = {};
let mockReplaceResult: { name: string; origin: unknown } | null = null;

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/context/SnackbarContext', () => ({ useSnackbar: () => ({ showSnackbar: mockShow }) }));
jest.mock('@/hooks/useFoodMass', () => ({
  useFoodMass: () => ({ formatMass: (grams: number) => `${grams} g` }),
}));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({ formatEnergyWithUnit: (kcal: number) => `${kcal} kcal` }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatRoundedDecimal: (value: number) => String(value) }),
}));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ intuitiveEatingMode: false }) }));
jest.mock('@/services/savedItemMatch', () => ({ savedRow: jest.fn() }));
jest.mock('@/services/pickedFoodIngredient', () => ({
  ingredientFromPickedFood: (...args: unknown[]) => mockIngredientFromPickedFood(...args),
  REFUSED_PICKS: {
    perServing: 'food.estimateReview.perServing',
    noNutrition: 'food.estimateReview.noNutrition',
    mealUnusable: 'food.estimateReview.mealUnusable',
  },
}));
jest.mock('@/utils/handleError', () => ({
  handleError: (...args: unknown[]) => mockHandleError(...args),
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({
    colors: {
      border: { light: '#cccccc' },
      background: { card: '#ffffff', primary: '#ffffff', secondary: '#eeeeee' },
      text: { primary: '#111111', secondary: '#666666' },
      accent: { primary: '#ff0000' },
    },
    skin: { plateOffset: { md: 0 }, outline: { regular: 1 }, tones: { dark: { outline: '#000' } } },
    iconSize: { md: 16 },
    themeMode: 'light',
  }),
  useSurfaceColor: () => '#ffffff',
}));
jest.mock('@/components/nutrition/IngredientReviewCard', () => ({
  IngredientReviewCard: ({ title, children }: { title: string; children: React.ReactNode }) => (
    <section>
      <h3>{title}</h3>
      {children}
    </section>
  ),
}));
jest.mock('@/components/cards/FoodInfoCard', () => ({
  FoodInfoCard: ({ food }: { food: { calories: number } }) => <div>total {food.calories}</div>,
}));
jest.mock('platework/src/components/TextInput', () => ({
  TextInput: ({
    label,
    value,
    onChangeText,
    editable,
  }: {
    label: string;
    value: string;
    onChangeText: (value: string) => void;
    editable?: boolean;
  }) => (
    <label>
      {label}
      <input
        value={value}
        disabled={editable === false}
        onChange={(event) => onChangeText(event.target.value)}
      />
    </label>
  ),
}));
jest.mock('@/components/modals/DraftIngredientDetailsModal', () => ({
  DraftIngredientDetailsModal: ({
    onApply,
    onRemove,
    onReplace,
  }: {
    onApply: (draft: unknown) => void;
    onRemove?: () => void;
    onReplace: (draft: unknown, pick: unknown) => Promise<{ name: string; origin: unknown } | null>;
  }) => {
    const { useState } = require('react');
    const [replaced, setReplaced] = useState<string>('');

    return (
      <div>
        <button onClick={() => onApply(mockDraft)}>Apply</button>
        {onRemove ? <button onClick={onRemove}>Remove</button> : null}
        <button
          onClick={async () => {
            const result = await onReplace(mockDraft, { name: 'Oats' });
            setReplaced(result ? `replaced ${result.name}` : '');
            mockReplaceResult = result;
          }}
        >
          Replace
        </button>
        <span>{replaced}</span>
      </div>
    );
  },
}));

const food = (id: string, basis: string, values: Record<string, number>) => ({
  id,
  name: id === 'f1' ? 'Chicken' : id === 'f2' ? 'Rice' : 'Egg',
  nutrition_basis: basis,
  calories: values.calories,
  protein: 0,
  carbs: 0,
  fat: 0,
  fiber: 0,
});

function envelope(options: { singleRow?: boolean } = {}): MealShareEnvelope {
  const foods = [
    food('f1', 'per_100g', { calories: 165 }),
    food('f2', 'per_100g', { calories: 130 }),
    food('f3', 'per_serving', { calories: 70 }),
  ];
  const mealFoods = [
    { id: 'mf1', meal_id: 'meal-1', food_id: 'f1', amount: 150, portion_id: null },
    { id: 'mf2', meal_id: 'meal-1', food_id: 'f2', amount: 200, portion_id: null },
    { id: 'mf3', meal_id: 'meal-1', food_id: 'f3', amount: 2, portion_id: null },
  ];
  const ingredients = [
    { name: 'Chicken', amount: 150, unit: 'g' as const, calories: 247.5 },
    { name: 'Rice', amount: 200, unit: 'g' as const, calories: 260 },
    { name: 'Egg', amount: 2, unit: 'serving' as const, calories: 140 },
    { name: 'Sauce', amount: 40, unit: 'g' as const, calories: 25 },
  ];

  return {
    _musclogShare: 1,
    kind: 'meal',
    kindVersion: 1,
    createdAtMs: 1,
    rootTable: 'meals',
    rootId: 'meal-1',
    records: {
      meals: [
        { id: 'meal-1', name: 'Lunch bowl' },
        { id: 'sub-1', name: 'Sauce' },
      ],
      meal_foods: options.singleRow ? [mealFoods[0]] : mealFoods,
      foods: options.singleRow ? [foods[0]] : foods,
      food_portions: [],
      meal_subrecipes: options.singleRow
        ? []
        : [{ id: 'ms1', meal_id: 'meal-1', subrecipe_meal_id: 'sub-1', amount_g: 40 }],
    },
    summary: {
      name: 'Lunch bowl',
      nutritionBasis: 'per_recipe',
      totals: { calories: 500, protein: 40, carbs: 60, fat: 10, fiber: 4 },
      hasImage: false,
      ingredients: options.singleRow ? ingredients.slice(0, 1) : ingredients,
    },
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockReplaceResult = null;
  mockDraft = {
    name: 'Chicken',
    grams: 150,
    nutritionPer100g: { calories: 165, protein: 31, carbs: 0, fat: 3.6, fiber: 0 },
    origin: {},
    sourceLabel: '',
  };
});

describe('MealShareReview', () => {
  it('lists every ingredient with the total and only editable rows as buttons', () => {
    render(<MealShareReview envelope={envelope()} onEdit={jest.fn()} />);

    expect(screen.getByText('Chicken')).toBeTruthy();
    expect(screen.getByText('Rice')).toBeTruthy();
    expect(screen.getByText('Egg')).toBeTruthy();
    expect(screen.getByText('Sauce')).toBeTruthy();
    expect(screen.getByText('total 500')).toBeTruthy();

    expect(screen.getAllByRole('button')).toHaveLength(2);
    const buttons = screen.getAllByRole('button');
    expect(buttons.map((button) => button.getAttribute('data-testid'))).toEqual([
      'meal-share-edit-mf1',
      'meal-share-edit-mf2',
    ]);
  });

  it('turns every row into plain text and disables the name when read only', () => {
    render(<MealShareReview envelope={envelope()} onEdit={jest.fn()} readOnly />);

    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.getByLabelText('food.createMeal.mealName')).toHaveProperty('disabled', true);
  });

  it.each([
    [{}, { kind: 'received' }],
    [null, { kind: 'custom' }],
    [{ foodId: 'abc' }, { kind: 'local', foodId: 'abc' }],
  ])('applies an edit with origin %p as food %p', (origin, food) => {
    const onEdit = jest.fn();
    mockDraft = { ...mockDraft, origin };
    render(<MealShareReview envelope={envelope()} onEdit={onEdit} />);

    fireEvent.click(screen.getAllByRole('button')[0]);
    fireEvent.click(screen.getByText('Apply'));

    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onEdit).toHaveBeenCalledWith({
      type: 'update',
      rowId: 'mf1',
      draft: expect.objectContaining({ name: 'Chicken', grams: 150, food }),
    });
    expect(screen.queryByText('Apply')).toBeNull();
  });

  it('offers Remove only when there is more than one row and removes that row', () => {
    const onEdit = jest.fn();
    const { unmount } = render(
      <MealShareReview envelope={envelope({ singleRow: true })} onEdit={onEdit} />
    );

    fireEvent.click(screen.getByRole('button'));
    expect(screen.queryByText('Remove')).toBeNull();
    unmount();

    render(<MealShareReview envelope={envelope()} onEdit={onEdit} />);
    fireEvent.click(screen.getAllByRole('button')[0]);
    fireEvent.click(screen.getByText('Remove'));

    expect(onEdit).toHaveBeenCalledWith({ type: 'remove', rowId: 'mf1' });
  });

  it('replaces an ingredient with the picked food when it resolves', async () => {
    mockIngredientFromPickedFood.mockResolvedValue({
      ok: true,
      value: {
        row: {
          name: 'Oats',
          foodId: 'local-oats',
          grams: 50,
          kcal: 190,
          protein: 7,
          carbs: 33,
          fat: 3,
          fiber: 5,
        },
        microsPer100g: { iron: 4 },
      },
    });
    render(<MealShareReview envelope={envelope()} onEdit={jest.fn()} />);

    fireEvent.click(screen.getAllByRole('button')[0]);
    fireEvent.click(screen.getByText('Replace'));

    await waitFor(() => expect(screen.getByText('replaced Oats')).toBeTruthy());
    expect(mockReplaceResult).toEqual(
      expect.objectContaining({
        origin: { foodId: 'local-oats' },
        microsPer100g: { iron: 4 },
      })
    );
    expect(mockShow).not.toHaveBeenCalled();
  });

  it('shows the refusal and returns null when the pick is per serving', async () => {
    mockIngredientFromPickedFood.mockResolvedValue({ ok: false, reason: 'perServing' });
    render(<MealShareReview envelope={envelope()} onEdit={jest.fn()} />);

    fireEvent.click(screen.getAllByRole('button')[0]);
    fireEvent.click(screen.getByText('Replace'));

    await waitFor(() =>
      expect(mockShow).toHaveBeenCalledWith('error', 'food.estimateReview.perServing')
    );
    expect(mockReplaceResult).toBeNull();
  });

  it('reports and shows a failure when the pick throws', async () => {
    mockIngredientFromPickedFood.mockRejectedValue(new Error('db down'));
    render(<MealShareReview envelope={envelope()} onEdit={jest.fn()} />);

    fireEvent.click(screen.getAllByRole('button')[0]);
    fireEvent.click(screen.getByText('Replace'));

    await waitFor(() =>
      expect(mockShow).toHaveBeenCalledWith('error', 'food.estimateReview.replaceFailed')
    );
    expect(mockHandleError).toHaveBeenCalledWith(
      expect.any(Error),
      'ShareIngredientModal.replace',
      {
        showSnackbar: false,
      }
    );
    expect(mockReplaceResult).toBeNull();
  });

  it('keeps the typed name exactly, trailing space included, and reports it', () => {
    const onEdit = jest.fn();
    render(<MealShareReview envelope={envelope()} onEdit={onEdit} />);

    const input = screen.getByLabelText('food.createMeal.mealName');
    fireEvent.change(input, { target: { value: 'Dinner ' } });

    expect(onEdit).toHaveBeenCalledWith({ type: 'rename', name: 'Dinner ' });
    expect((input as HTMLInputElement).value).toBe('Dinner ');
  });
});
