import { fireEvent, render, screen } from '@testing-library/react';

import { DailyIntakeCard } from '@/components/cards/DailySummaryCard/DailyIntakeCard';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

type MockButtonProps = { label: string; onPress?: () => void };

function mockRenderButton({ label, onPress }: MockButtonProps) {
  const { createElement } = require('react');

  return createElement('button', { onClick: onPress, type: 'button' }, label);
}

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
let mockIntuitiveEatingMode = false;
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ intuitiveEatingMode: mockIntuitiveEatingMode }),
}));
jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({ formatEnergy: (value: number) => String(value), unitLabel: 'kcal' }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatInteger: (value: number) => String(value) }),
}));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => {} },
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('platework/src/components/Button', () => ({
  Button: (props: MockButtonProps) => mockRenderButton(props),
}));

const mockedTheme = jest.mocked(useTheme);

const macros = { protein: 120, carbs: 200, fats: 60, fiber: 25 };

describe('DailyIntakeCard', () => {
  beforeEach(() => {
    mockedTheme.mockReturnValue(THEMES['kinetic-depth']);
  });

  it('shows the consumed energy under the eaten label', () => {
    render(<DailyIntakeCard consumed={1850.4} macros={macros} />);

    expect(screen.getByText('1850')).toBeTruthy();
    expect(screen.getByText('kcal')).toBeTruthy();
    expect(screen.getByText('dailySummaryCard.eaten')).toBeTruthy();
  });

  it('hides a macro whose nutritionDisplay flag is 0', () => {
    render(<DailyIntakeCard consumed={900} macros={macros} nutritionDisplay="01101" />);

    expect(screen.queryByText('dailySummaryCard.carbs')).toBeNull();
    expect(screen.getByText('dailySummaryCard.protein')).toBeTruthy();
    expect(screen.getByText('dailySummaryCard.fats')).toBeTruthy();
    expect(screen.queryByText('dailySummaryCard.fiber')).toBeNull();
  });

  it('renders the prompt note and calls its onPress from the button', () => {
    const onPress = jest.fn();
    render(
      <DailyIntakeCard
        consumed={0}
        macros={macros}
        prompt={{ note: 'Log your first meal', label: 'Add food', onPress }}
      />
    );

    expect(screen.getByText('Log your first meal')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Add food' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('hides the prompt and masks the energy in intuitive mode', () => {
    mockIntuitiveEatingMode = true;
    render(
      <DailyIntakeCard
        consumed={1850}
        macros={macros}
        prompt={{ note: 'Log your first meal', label: 'Add food', onPress: jest.fn() }}
      />
    );

    expect(screen.queryByRole('button', { name: 'Add food' })).toBeNull();
    expect(screen.queryByText('Log your first meal')).toBeNull();
    expect(screen.getAllByText('0')).toHaveLength(1 + Object.keys(macros).length);
    expect(screen.queryByText('1850')).toBeNull();
    mockIntuitiveEatingMode = false;
  });
});
