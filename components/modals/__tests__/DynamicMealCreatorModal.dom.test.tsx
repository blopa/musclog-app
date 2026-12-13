import { fireEvent, render, screen, within } from '@testing-library/react';

import DynamicMealCreatorModal from '@/components/modals/DynamicMealCreatorModal';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/database/database-instance', () => ({ database: {} }));
jest.mock('react-i18next', () => {
  const value = { t: (key: string) => key, i18n: { language: 'en-US', exists: () => false } };
  return { useTranslation: () => value };
});
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: 'metric', intuitiveEatingMode: false, energyUnit: 'kcal' }),
}));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({
    formatEnergy: (val: number) => String(Math.round(val)),
    unitLabel: 'kcal',
  }),
}));
jest.mock('@/hooks/useFoodMass', () => ({
  useFoodMass: () => ({ formatMass: (val: number) => `${val} g` }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatRoundedDecimal: (val: number) => String(val) }),
}));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: jest.fn() }),
}));
jest.mock('@/database/services/MealService', () => ({
  MealService: { createMealFromFoods: jest.fn() },
}));
jest.mock('@/database/services/syncMealPortionFromForm', () => ({
  syncMealPortionFromForm: jest.fn(),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/components/cards/MealNutritionHighlightCard', () => ({
  MealNutritionHighlightCard: () => null,
}));
jest.mock('@/components/FilterTabs', () => ({ FilterTabs: () => null }));
jest.mock('react-native-keyboard-controller', () => ({
  KeyboardAwareScrollView: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    visible,
    children,
    footer,
  }: {
    visible: boolean;
    children?: React.ReactNode;
    footer?: React.ReactNode;
  }) =>
    visible ? (
      <div>
        <div data-testid="modal-body">{children}</div>
        <div data-testid="modal-footer">{footer}</div>
      </div>
    ) : null,
}));
jest.mock('@/components/modals/AddFoodItemToMealModal', () => ({
  AddFoodItemToMealModal: ({ visible }: { visible: boolean }) =>
    visible ? <div data-testid="add-food-item-modal" /> : null,
}));

describe('DynamicMealCreatorModal builder footer', () => {
  it('renders both Add Food and Finish & save inside the modal footer and opens AddFoodItemToMealModal on tap', () => {
    render(<DynamicMealCreatorModal visible onClose={jest.fn()} onSaved={jest.fn()} />);

    const footer = screen.getByTestId('modal-footer');
    const body = screen.getByTestId('modal-body');

    expect(within(footer).getByText('meals.dynamicCreator.addFood')).toBeTruthy();
    expect(within(footer).getByText('meals.dynamicCreator.finishAndSave')).toBeTruthy();
    expect(within(body).queryByText('meals.dynamicCreator.addFood')).toBeNull();
    expect(screen.queryByTestId('add-food-item-modal')).toBeNull();

    fireEvent.click(within(footer).getByText('meals.dynamicCreator.addFood'));

    expect(screen.getByTestId('add-food-item-modal')).toBeTruthy();
  });
});
