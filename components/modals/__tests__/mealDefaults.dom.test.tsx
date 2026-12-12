import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';

import { FoodMealTrackingDetailsModal } from '@/components/modals/FoodMealTrackingDetailsModal';
import type Food from '@/database/models/Food';

// A declaration, so it exists when the mocks below are built for the hoisted import.
function mockNull() {
  return null;
}

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('react-i18next', () => {
  const value = {
    t: (key: string, params?: Record<string, string>) =>
      params ? `${key} ${Object.values(params).join(' ')}` : key,
    i18n: { language: 'en-US' },
  };
  return { useTranslation: () => value };
});
jest.mock('react-native-keyboard-controller', () => ({}));
jest.mock('@/hooks/useDateFnsLocale', () => ({
  useDateFnsLocale: () => require('date-fns/locale').enUS,
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: 'metric', foodSearchSource: 'openfood' }),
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
jest.mock('@/components/FilterTabs', () => ({
  FilterTabs: ({ tabs }: { tabs: { id: string; label: string }[] }) => (
    <div>{tabs.map((tab) => tab.label).join(',')}</div>
  ),
}));
jest.mock('@/components/FoodSourceCredit', () => ({ FoodSourceCredit: mockNull }));
jest.mock('@/components/MacroInput', () => ({ MacroInput: mockNull }));
jest.mock('@/components/MicronutrientsExpandableSection', () => ({
  micronutrientFormStringsFromMicros: () => ({}),
  MicronutrientsExpandableSection: mockNull,
}));
jest.mock('@/components/ServingSizeSelector', () => ({ ServingSizeSelector: mockNull }));
jest.mock('@/components/theme/Button', () => ({
  Button: ({ label }: { label: string }) => <button type="button">{label}</button>,
}));
jest.mock('@/components/theme/StepperInput', () => ({ StepperInput: mockNull }));
jest.mock('@/components/theme/TextInput', () => ({ TextInput: mockNull }));
jest.mock('@/components/modals/DatePickerInput', () => ({ DatePickerInput: mockNull }));
jest.mock('@/components/modals/DatePickerModal', () => ({ DatePickerModal: mockNull }));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    visible,
    children,
    footer,
  }: {
    visible: boolean;
    children: React.ReactNode;
    footer?: React.ReactNode;
  }) =>
    visible ? (
      <div>
        {children}
        {footer}
      </div>
    ) : null,
}));
jest.mock('@/components/modals/TimePickerInput', () => ({ TimePickerInput: mockNull }));
jest.mock('@/components/modals/TimePickerModal', () => ({ TimePickerModal: mockNull }));

function renderModal(props: Partial<React.ComponentProps<typeof FoodMealTrackingDetailsModal>>) {
  const food = { id: 'food-1', name: 'Oats' } as unknown as Food;

  return render(
    <QueryClientProvider client={new QueryClient()}>
      <FoodMealTrackingDetailsModal visible food={food} onClose={jest.fn()} {...props} />
    </QueryClientProvider>
  );
}

function actionLabel(): string {
  return screen.getByRole('button', { name: /food\.foodDetails\.addTo/ }).textContent ?? '';
}

describe('FoodMealTrackingDetailsModal default meal', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 0, 15, 15, 12));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('defaults to the meal of the clock when no initial meal is given', () => {
    renderModal({});

    expect(actionLabel()).toContain('food.meals.dinner');
  });

  it('uses the initial meal when one is given', () => {
    renderModal({ initialMealType: 'breakfast' });

    expect(actionLabel()).toContain('food.meals.breakfast');
    expect(actionLabel()).not.toContain('food.meals.dinner');
  });

  it('re-reads the clock when the modal is reopened', () => {
    const food = { id: 'food-1', name: 'Oats' } as unknown as Food;
    const client = new QueryClient();
    const { rerender } = render(
      <QueryClientProvider client={client}>
        <FoodMealTrackingDetailsModal visible={false} food={food} onClose={jest.fn()} />
      </QueryClientProvider>
    );

    jest.setSystemTime(new Date(2026, 0, 15, 8, 0));
    rerender(
      <QueryClientProvider client={client}>
        <FoodMealTrackingDetailsModal visible food={food} onClose={jest.fn()} />
      </QueryClientProvider>
    );

    expect(actionLabel()).toContain('food.meals.breakfast');
  });
});
