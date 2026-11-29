import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';

import { FoodMealTrackingDetailsModal } from '@/components/modals/FoodMealTrackingDetailsModal';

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
  FoodNutritionSectionCard: mockNull,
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
jest.mock('@/components/modals/FullScreenModal', () => ({ FullScreenModal: mockNull }));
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
    // The camera hides its "searching" overlay on this call.
    expect(onBarcodeLookupComplete).toHaveBeenCalled();
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });
});
