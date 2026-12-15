import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { FoodMealTrackingDetailsModal } from '@/components/modals/FoodMealTrackingDetailsModal';
import type Meal from '@/database/models/Meal';

// A declaration, so it exists when the mocks below are built for the hoisted import.
function mockNull() {
  return null;
}

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('react-i18next', () => {
  const value = { t: (key: string) => key, i18n: { language: 'en-US' } };
  return { useTranslation: () => value };
});
jest.mock('react-native-keyboard-controller', () => ({}));
jest.mock('@/hooks/useDateFnsLocale', () => ({
  useDateFnsLocale: () => require('date-fns/locale').enUS,
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
let mockUnits = 'metric';
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: mockUnits, foodSearchSource: 'openfood' }),
}));
jest.mock('@/components/modals/TrackedAmountInput', () => ({
  TrackedAmountInput: ({
    value,
    onChange,
  }: {
    value: number;
    onChange: (update: (previous: number) => number) => void;
  }) => (
    <button onClick={() => onChange((previous) => previous + 10)} type="button">
      amount {value}
    </button>
  ),
}));
jest.mock('@/hooks/useEnergyUnit', () => {
  const value = { energyUnit: 'kcal', unitLabel: 'kcal', toDisplay: (v: number) => v };
  return { useEnergyUnit: () => value };
});
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/context/SnackbarContext', () => {
  const value = { showSnackbar: jest.fn() };
  return { useSnackbar: () => value };
});
jest.mock('@/database/database-instance', () => ({ database: {} }));
jest.mock('@/database/models/Food', () => ({ __esModule: true, default: class {} }));
jest.mock('@/database/models/FoodPortion', () => ({ __esModule: true, default: class {} }));
jest.mock('@/database/models/Meal', () => ({ __esModule: true, default: class {} }));
jest.mock('@/database/services/FoodService', () => ({
  FoodService: { getFoodByBarcode: jest.fn(async () => null) },
}));
jest.mock('@/database/services/FoodPortionService', () => ({ FoodPortionService: {} }));
jest.mock('@/database/services/MealService', () => ({ MealService: {} }));
const mockResolveMeals = jest.fn();
jest.mock('@/database/services/mealResolution', () => ({
  ZERO_MEAL_NUTRIENTS: { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 },
  resolveMeals: (ids: string[]) => mockResolveMeals(ids),
}));
jest.mock('@/hooks/useFoodEditForm', () => {
  const reset = () => undefined;
  const form = {
    editedOverrides: null,
    editForm: null,
    reset,
  };
  return { useFoodEditForm: () => form };
});
jest.mock('@/hooks/useFoodMealTrackingActions', () => ({
  useFoodMealTrackingActions: () => ({}),
}));
jest.mock('@/components/modals/useBarcodeCameraModal', () => ({
  useBarcodeCameraModal: () => ({ openScanner: undefined, scanner: null }),
}));
jest.mock('@/components/modals/FoodNotFoundModal', () => ({
  FoodNotFoundModal: () => <div>food-not-found</div>,
}));
jest.mock('@/components/ai/AiOutputNotice', () => ({ AiOutputNotice: mockNull }));
jest.mock('@/components/BarcodeInput', () => ({ BarcodeInput: mockNull }));
jest.mock('@/components/BottomPopUp', () => ({ BottomPopUp: mockNull }));
jest.mock('@/components/cards/FoodNutritionSectionCard', () => ({
  FoodNutritionSectionCard: ({
    nutritionalData,
    ingredients,
  }: {
    nutritionalData: { calories: number };
    ingredients?: { name: string; grams: number; kcal: number }[];
  }) => (
    <div>
      <div>total {nutritionalData.calories}</div>
      {ingredients?.map((item) => (
        <div key={item.name}>{`${item.name} ${item.grams} ${item.kcal}`}</div>
      ))}
    </div>
  ),
}));
jest.mock('@/components/cards/MealNutritionHighlightCard', () => ({}));
jest.mock('@/components/FilterTabs', () => ({ FilterTabs: mockNull }));
jest.mock('@/components/FoodSourceCredit', () => ({ FoodSourceCredit: mockNull }));
jest.mock('@/components/MacroInput', () => ({ MacroInput: mockNull }));
jest.mock('@/components/MicronutrientsExpandableSection', () => ({
  micronutrientFormStringsFromMicros: () => ({}),
  MicronutrientsExpandableSection: mockNull,
}));
jest.mock('@/components/ServingSizeSelector', () => ({ ServingSizeSelector: mockNull }));
jest.mock('@/components/theme/Button', () => ({ Button: mockNull }));
jest.mock('@/components/theme/StepperInput', () => ({ StepperInput: mockNull }));
jest.mock('@/components/theme/TextInput', () => ({ TextInput: mockNull }));
jest.mock('@/components/modals/DatePickerInput', () => ({ DatePickerInput: mockNull }));
jest.mock('@/components/modals/DatePickerModal', () => ({ DatePickerModal: mockNull }));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({ visible, children }: { visible: boolean; children: React.ReactNode }) =>
    visible ? children : null,
}));
jest.mock('@/components/modals/TimePickerInput', () => ({ TimePickerInput: mockNull }));
jest.mock('@/components/modals/TimePickerModal', () => ({ TimePickerModal: mockNull }));

describe('FoodMealTrackingDetailsModal barcode lookup', () => {
  it('ends the search with "not found" when the lookup cannot be completed', async () => {
    global.fetch = jest.fn(async () => {
      throw new TypeError('Network request failed');
    }) as unknown as typeof fetch;
    const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
    const onBarcodeLookupComplete = jest.fn();

    render(
      <QueryClientProvider client={client}>
        <FoodMealTrackingDetailsModal
          visible
          barcode="123"
          onClose={jest.fn()}
          onBarcodeLookupComplete={onBarcodeLookupComplete}
        />
      </QueryClientProvider>
    );

    await waitFor(() => expect(screen.getByText('food-not-found')).toBeTruthy());
    expect(onBarcodeLookupComplete).toHaveBeenCalled();
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });
});

describe('FoodMealTrackingDetailsModal saved meal', () => {
  it('shows the totals and ingredients of a saved meal', async () => {
    const meal = { id: 'meal-1', isFavorite: false, resolvedNutritionBasis: 'per_recipe' };
    const nutrients = { calories: 300, protein: 10, carbs: 50, fat: 5, fiber: 8 };
    mockResolveMeals.mockResolvedValue(
      new Map([
        [
          meal.id,
          {
            totalNutrients: nutrients,
            rawGrams: 80,
            foods: [{ food: { name: 'Oats' }, referenceGrams: 80, nutrients }],
            subrecipes: [],
          },
        ],
      ])
    );

    render(
      <QueryClientProvider client={new QueryClient()}>
        <FoodMealTrackingDetailsModal visible meal={meal as unknown as Meal} onClose={jest.fn()} />
      </QueryClientProvider>
    );

    expect(await screen.findByText('Oats 80 300')).toBeTruthy();
    expect(screen.getByText('total 300')).toBeTruthy();
  });

  it('keeps the amount the person typed when the units or language change under it', async () => {
    const meal = { id: 'meal-1', isFavorite: false, resolvedNutritionBasis: 'per_recipe' };
    const nutrients = { calories: 300, protein: 10, carbs: 50, fat: 5, fiber: 8 };
    mockResolveMeals.mockResolvedValue(
      new Map([[meal.id, { totalNutrients: nutrients, rawGrams: 80, foods: [], subrecipes: [] }]])
    );
    const element = (
      <QueryClientProvider client={new QueryClient()}>
        <FoodMealTrackingDetailsModal visible meal={meal as unknown as Meal} onClose={jest.fn()} />
      </QueryClientProvider>
    );

    mockUnits = 'metric';
    const { rerender } = render(element);
    expect(await screen.findByText('amount 80')).toBeTruthy();

    fireEvent.click(screen.getByText('amount 80'));
    expect(screen.getByText('amount 90')).toBeTruthy();

    mockUnits = 'imperial';
    rerender(element);
    await waitFor(() => expect(mockResolveMeals).toHaveBeenCalledTimes(2));

    expect(await screen.findByText('amount 90')).toBeTruthy();
    expect(screen.queryByText('amount 80')).toBeNull();
    mockUnits = 'metric';
  });
});
