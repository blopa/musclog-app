import { createElement } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';

import { CaloriesBurnedCard } from '@/components/cards/CaloriesBurnedCard';
import { useDefaultNutritionGoals } from '@/hooks/useDefaultNutritionGoals';
import { useEmpiricalTDEE } from '@/hooks/useEmpiricalTDEE';
import { useNeedsSetup } from '@/hooks/useNeedsSetup';

type MockButtonProps = { label: string; onPress?: () => void; testID?: string };

const mockNavigate = jest.fn();
const mockFinishSetup = jest.fn();

function mockRenderButton({ label, onPress, testID }: MockButtonProps) {
  return createElement(
    'button',
    { 'data-testid': testID, onClick: onPress, type: 'button' },
    label
  );
}

function mockFormatEnergy(value: number) {
  return String(value);
}

jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').THEMES['kinetic-depth'],
}));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => {} },
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('expo-router', () => ({
  useRouter: () => ({ navigate: mockNavigate }),
}));
jest.mock('@react-native-vector-icons/material-icons/static', () => () => null);
jest.mock('@/components/theme/Button', () => ({
  Button: (props: MockButtonProps) => mockRenderButton(props),
}));
jest.mock('@/hooks/useNeedsSetup', () => ({ useNeedsSetup: jest.fn() }));
jest.mock('@/hooks/useDefaultNutritionGoals', () => ({ useDefaultNutritionGoals: jest.fn() }));
jest.mock('@/hooks/useEmpiricalTDEE', () => ({ useEmpiricalTDEE: jest.fn() }));
jest.mock('@/hooks/useCircadianBurn', () => ({
  useCircadianBurn: () => ({ blockKey: 'morning', burned: 100, dayProgress: 0.1 }),
}));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({
    formatEnergy: mockFormatEnergy,
    formatEnergyWithUnit: mockFormatEnergy,
    unitLabel: 'kcal',
  }),
}));
jest.mock('@/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('@/components/modals/CircadianScienceModal', () => ({
  CircadianScienceModal: () => null,
}));
jest.mock('@/components/nutrition/PastTdeeWindowNote', () => ({
  PastTdeeWindowNote: () => null,
}));
jest.mock('@/components/theme/SkeletonLoader', () => ({
  useSkeletonMask: () => (node: unknown) => node,
}));

const mockedNeedsSetup = jest.mocked(useNeedsSetup);
const mockedGoals = jest.mocked(useDefaultNutritionGoals);
const mockedTdee = jest.mocked(useEmpiricalTDEE);

function renderCard() {
  return render(createElement(CaloriesBurnedCard));
}

describe('CaloriesBurnedCard without a TDEE', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedGoals.mockReturnValue({ planData: null, isLoading: false } as never);
    mockedTdee.mockReturnValue({ tdee: null, historicalWindow: null, isLoading: false } as never);
  });

  it('offers Finish setup and calls finishSetup when the person still needs setup', () => {
    mockedNeedsSetup.mockReturnValue({ needsSetup: true, finishSetup: mockFinishSetup } as never);
    renderCard();

    fireEvent.click(screen.getByTestId('burned-finish-setup'));

    expect(mockFinishSetup).toHaveBeenCalledTimes(1);
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(screen.queryByTestId('burned-open-profile')).toBeNull();
  });

  it('opens the profile without finishSetup when a profile exists but data is missing', () => {
    mockedNeedsSetup.mockReturnValue({ needsSetup: false, finishSetup: mockFinishSetup } as never);
    renderCard();

    fireEvent.click(screen.getByTestId('burned-open-profile'));

    expect(mockNavigate).toHaveBeenCalledWith('/app/profile');
    expect(mockFinishSetup).not.toHaveBeenCalled();
    expect(screen.queryByTestId('burned-finish-setup')).toBeNull();
  });

  it('renders neither button when a TDEE is known', () => {
    mockedNeedsSetup.mockReturnValue({ needsSetup: false, finishSetup: mockFinishSetup } as never);
    mockedTdee.mockReturnValue({ tdee: 2500, historicalWindow: null, isLoading: false } as never);
    renderCard();

    expect(screen.queryByTestId('burned-finish-setup')).toBeNull();
    expect(screen.queryByTestId('burned-open-profile')).toBeNull();
  });
});
