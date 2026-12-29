import { fireEvent, render } from '@testing-library/react';
import type { ReactNode } from 'react';

import { DailySummaryCard } from '@/components/cards/DailySummaryCard/DailySummaryCard';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  LANGUAGE_MULTIPLIERS: {},
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
let mockIntuitiveEatingMode = false;
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ intuitiveEatingMode: mockIntuitiveEatingMode }),
}));
jest.mock('platework/src/hooks/useDisplayFont', () => ({
  useDisplayFont: () => ({ fontStyle: 'italic' }),
}));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({ formatEnergy: String, unitLabel: 'kcal' }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatInteger: String, formatDecimal: String }),
}));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('platework/src/components/MenuButton', () => ({
  MenuButton: ({
    color,
    onPress,
    testID,
  }: {
    color: string;
    onPress: () => void;
    testID?: string;
  }) => (
    <button style={{ color }} onClick={onPress} data-testid={testID}>
      menu
    </button>
  ),
}));
jest.mock('lucide-react-native', () => ({
  AlertCircle: () =>
    require('react').createElement('span', { 'data-testid': 'threshold-alert-icon' }),
  CheckCircle2: () =>
    require('react').createElement('span', { 'data-testid': 'threshold-check-icon' }),
}));
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode }) =>
      require('react').createElement(tag, props, children);
  return {
    __esModule: true,
    default: host('svg'),
    Circle: host('circle'),
    G: host('g'),
    Path: host('path'),
    Polygon: host('polygon'),
  };
});

describe('DailySummaryCard skin', () => {
  it.each(['kinetic-depth', 'kinetic-retro'] as const)('shows the same numbers on %s', (name) => {
    const theme = THEMES[name];
    jest.mocked(useTheme).mockReturnValue(theme);
    const { container, getByText } = render(
      <DailySummaryCard calories={{ consumed: 500, goal: 2000 }} />
    );
    expect(getByText('500')).toBeTruthy();
    const padded = Array.from(container.querySelectorAll<HTMLElement>('div')).filter(
      (node) => node.style.paddingRight === `${theme.skin.plateOffset.lg}px`
    );
    if (name === 'kinetic-retro') {
      expect(padded.length).toBeGreaterThan(0);
      expect(container.querySelector('svg')).not.toBeNull();
      expect((getByText('500') as HTMLElement).style.fontStyle).toBe('italic');
    } else {
      expect(container.querySelector('svg')).toBeNull();
      expect(padded).toHaveLength(0);
    }
  });
});

describe('DailySummaryCard menu', () => {
  it.each(['kinetic-depth', 'kinetic-retro'] as const)('uses the card ink on %s', (name) => {
    const theme = THEMES[name];
    jest.mocked(useTheme).mockReturnValue(theme);
    const { getByRole } = render(
      <DailySummaryCard
        calories={{ consumed: 500, goal: 2000 }}
        menu={{ onPress: jest.fn(), accessibilityLabel: 'menu' }}
      />
    );
    const expected = document.createElement('span');
    expected.style.color = theme.colors.colorfulCard.ink;

    expect((getByRole('button') as HTMLElement).style.color).toBe(expected.style.color);
  });
});

describe('DailySummaryCard figures', () => {
  it('shows whole numbers, with the remaining energy taken from the rounded total', () => {
    jest.mocked(useTheme).mockReturnValue(THEMES['kinetic-depth']);
    const zero = { value: 0, goal: 10 };
    const { getByText, queryByText } = render(
      <DailySummaryCard
        calories={{ consumed: 1150.5, goal: 2781 }}
        macros={{ protein: { value: 51.4, goal: 160 }, carbs: zero, fats: zero, fiber: zero }}
        secondaryNutrients={{ alcohol: 0.3 }}
        weeklyAverages={{ calories: 2000, protein: 120.6, carbs: 0, fats: 0, fiber: 0 }}
      />
    );

    expect(getByText('1151')).toBeTruthy();
    expect(getByText('1630 dailySummaryCard.remaining')).toBeTruthy();
    expect(getByText('51')).toBeTruthy();
    expect(getByText('121')).toBeTruthy();
    expect(queryByText('dailySummaryCard.alcoholLabel')).toBeNull();
  });
});

describe('DailySummaryCard loading', () => {
  it('keeps the card layout, hidden from assistive tech, with a bar over each figure', () => {
    jest.mocked(useTheme).mockReturnValue(THEMES['kinetic-depth']);
    const { container, getByText } = render(
      <DailySummaryCard isLoading calories={{ consumed: 500, goal: 2000 }} />
    );
    const card = container.firstChild as HTMLElement;

    expect(card.getAttribute('aria-hidden')).toBe('true');

    for (const figure of ['500', '/ 2000', 'kcal']) {
      const bar = getByText(figure).closest('[aria-hidden="true"]');
      expect(bar).not.toBeNull();
      expect(bar).not.toBe(card);
    }
  });
});

it('uses separate inset macro readouts and keeps the weekly menu and hidden values working', () => {
  jest.mocked(useTheme).mockReturnValue(THEMES['kinetic-retro']);
  mockIntuitiveEatingMode = true;
  const onPress = jest.fn();
  const amount = { value: 8, goal: 20 };
  const { getByTestId, getAllByTestId, queryByText } = render(
    <DailySummaryCard
      calories={{ consumed: 500, goal: 2000 }}
      macros={{ protein: amount, carbs: amount, fats: amount, fiber: amount }}
      weeklyAverages={{ calories: 2661, protein: 111, carbs: 312, fats: 110, fiber: 20 }}
      menu={{ onPress, accessibilityLabel: 'Open summary menu', testID: 'summary-menu' }}
    />
  );
  expect(getByTestId('stat-protein').textContent).toContain('0');
  expect(getByTestId('stat-fiber')).toBeTruthy();
  expect(queryByText('111')).toBeNull();
  expect(queryByText('2661')).toBeNull();
  fireEvent.click(getAllByTestId('summary-menu')[1]);
  expect(onPress).toHaveBeenCalledTimes(1);
  mockIntuitiveEatingMode = false;
});

describe('DailySummaryCard intuitive mode threshold masking', () => {
  afterEach(() => {
    mockIntuitiveEatingMode = false;
  });

  it('hides threshold icons, status labels, and indicator colors when intuitive mode is on', () => {
    const theme = THEMES['kinetic-depth'];
    jest.mocked(useTheme).mockReturnValue(theme);
    mockIntuitiveEatingMode = true;

    const { container, queryAllByTestId, queryByText } = render(
      <DailySummaryCard
        calories={{ consumed: 2000, goal: 2000 }}
        macros={{
          protein: { value: 200, goal: 150 },
          carbs: { value: 200, goal: 200 },
          fats: { value: 50, goal: 50 },
          fiber: { value: 30, goal: 30 },
        }}
        highlightThresholdStyle="default"
      />
    );

    expect(queryByText('dailySummaryCard.goalReached')).toBeNull();
    expect(queryByText('dailySummaryCard.goalExceeded')).toBeNull();
    expect(queryAllByTestId('threshold-check-icon')).toHaveLength(0);
    expect(queryAllByTestId('threshold-alert-icon')).toHaveLength(0);

    const reachedProbe = document.createElement('div');
    reachedProbe.style.backgroundColor = theme.colors.status.brandBright;
    const exceededProbe = document.createElement('div');
    exceededProbe.style.backgroundColor = theme.colors.status.errorLight;

    const coloredNodes = Array.from(container.querySelectorAll<HTMLElement>('*')).filter(
      (node) =>
        node.style.backgroundColor === reachedProbe.style.backgroundColor ||
        node.style.backgroundColor === exceededProbe.style.backgroundColor ||
        node.style.color === reachedProbe.style.backgroundColor ||
        node.style.color === exceededProbe.style.backgroundColor
    );
    expect(coloredNodes).toHaveLength(0);
  });
});
