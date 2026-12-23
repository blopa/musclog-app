import { fireEvent, render, screen } from '@testing-library/react';

import { ScannedFoodDetailsModal } from '@/components/modals/ScannedFoodDetailsModal';

let mockLookup: object = {};

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/database/database-instance', () => ({ database: {} }));
jest.mock('react-i18next', () => {
  const value = { t: (key: string) => key, i18n: { language: 'en-US' } };
  return { useTranslation: () => value };
});
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ intuitiveEatingMode: false, alwaysAllowFoodEditing: false }),
}));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({ energyUnit: 'kcal', unitLabel: 'kcal', toDisplay: (v: number) => v }),
}));
jest.mock('@/hooks/useFoodProductDetails', () => ({ useFoodProductDetails: () => mockLookup }));
jest.mock('@/hooks/useAlternateBarcodeSource', () => ({
  useAlternateBarcodeSource: () => ({ refetchedProductDetails: null }),
}));
jest.mock('@/hooks/useFoodEditForm', () => ({
  useFoodEditForm: () => ({ editedOverrides: null, editForm: null }),
}));
jest.mock('@/database/services/FoodMealTrackingActionService', () => ({
  FoodMealTrackingActionService: {},
}));
jest.mock('@/database/services/FoodService', () => ({ FoodService: {} }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/components/BarcodeInput', () => ({ BarcodeInput: () => null }));
jest.mock('@/components/cards/FoodNutritionSectionCard', () => ({
  FoodNutritionSectionCard: () => null,
}));
jest.mock('@/components/ServingSizeSelector', () => ({ ServingSizeSelector: () => null }));
jest.mock('@/components/MacroInput', () => ({ MacroInput: () => null }));
jest.mock('@/components/MicronutrientsExpandableSection', () => ({
  MicronutrientsExpandableSection: () => null,
}));
jest.mock('@/components/FoodSourceCredit', () => ({ FoodSourceCredit: () => null }));
jest.mock('@/components/modals/useBarcodeCameraModal', () => ({
  useBarcodeCameraModal: () => ({ openScanner: undefined, scanner: null }),
}));
jest.mock('@/components/BottomPopUp', () => ({
  BottomPopUp: ({ visible, children }: { visible: boolean; children?: React.ReactNode }) =>
    visible ? <div data-testid="sheet">{children}</div> : null,
}));
jest.mock('@/components/theme/Button', () => ({
  Button: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));
jest.mock('@/components/modals/FoodNotFoundModal', () => ({
  FoodNotFoundModal: ({
    isAiEnabled,
    searchLabel,
    onSearchAgain,
    onCreateCustom,
  }: {
    isAiEnabled: boolean;
    searchLabel: string;
    onSearchAgain: () => void;
    onCreateCustom: () => void;
  }) => (
    <div>
      <span>ai:{String(isAiEnabled)}</span>
      <button onClick={onSearchAgain}>{searchLabel}</button>
      <button onClick={onCreateCustom}>create</button>
    </div>
  ),
}));

const renderModal = () => {
  const props = { onSearchAgain: jest.fn(), onCreateCustom: jest.fn() };
  render(<ScannedFoodDetailsModal visible onClose={jest.fn()} barcode="123" {...props} />);
  return props;
};

describe('ScannedFoodDetailsModal lookup without a product', () => {
  it('offers search and create, without the AI scan, when the barcode is unknown', () => {
    mockLookup = { data: { status: 'failure' }, isLoading: false, isError: false };
    const { onSearchAgain, onCreateCustom } = renderModal();

    expect(screen.getByText('ai:false')).toBeTruthy();
    fireEvent.click(screen.getByText('food.addFoodItemToMeal.searchByName'));
    fireEvent.click(screen.getByText('create'));

    expect(onSearchAgain).toHaveBeenCalled();
    expect(onCreateCustom).toHaveBeenCalled();
  });

  it('shows neither while the lookup is running', () => {
    mockLookup = { data: undefined, isLoading: true, isError: false };
    renderModal();

    expect(screen.getByText('common.loading')).toBeTruthy();
    expect(screen.queryByText('create')).toBeNull();
  });

  it('does not call a failed lookup "not found" and lets it be retried', () => {
    const refetch = jest.fn();
    mockLookup = { data: undefined, isLoading: false, isError: true, refetch };
    renderModal();

    expect(screen.queryByText('create')).toBeNull();
    expect(screen.getByText('food.addFoodItemToMeal.lookupFailed')).toBeTruthy();
    fireEvent.click(screen.getByText('common.tryAgain'));
    expect(refetch).toHaveBeenCalled();
  });
});
