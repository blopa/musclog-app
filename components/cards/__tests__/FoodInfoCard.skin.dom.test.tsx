import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { FoodInfoCard } from '@/components/cards/FoodInfoCard';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';
import { MACRO_TONES } from '@/utils/skin';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));

let mockIntuitiveEatingMode = false;
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ intuitiveEatingMode: mockIntuitiveEatingMode }),
}));

jest.mock('@/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));

jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({
    formatEnergy: (value: number, options?: Intl.NumberFormatOptions) =>
      new Intl.NumberFormat('en-US', {
        maximumFractionDigits: 0,
        ...options,
      }).format(value),
    unitLabel: 'kcal',
  }),
}));

jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    formatInteger: (value: number, options?: Intl.NumberFormatOptions) =>
      new Intl.NumberFormat('en-US', {
        maximumFractionDigits: 0,
        useGrouping: false,
        ...options,
      }).format(value),
    formatRoundedDecimal: (
      value: number,
      fractionDigits: number,
      options?: Intl.NumberFormatOptions
    ) =>
      new Intl.NumberFormat('en-US', {
        minimumFractionDigits: 0,
        maximumFractionDigits: fractionDigits,
        useGrouping: false,
        ...options,
      }).format(value),
  }),
}));

jest.mock('@/components/theme/MacrosPizzaChart', () => ({
  MacrosPizzaChart: ({ size }: { size: number }) => (
    <div data-testid="macro-chart" style={{ width: size, height: size }} />
  ),
}));

jest.mock('@/components/decorativeSvgProps', () => ({
  DECORATIVE_SVG_PROPS: { 'aria-hidden': true },
}));

jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);

  return {
    __esModule: true,
    default: host('svg'),
    Circle: host('circle'),
    G: host('g'),
    Path: host('path'),
    Polygon: host('polygon'),
    Rect: host('rect'),
  };
});

jest.mock('lucide-react-native', () => ({
  Info: () => null,
}));

const useThemeMock = useTheme as jest.Mock;

const food = {
  name: 'Chicken breast',
  category: 'Meat',
  calories: 165,
  protein: 31,
  carbs: 0,
  fat: 4,
};

describe('FoodInfoCard skin', () => {
  beforeEach(() => {
    mockIntuitiveEatingMode = false;
  });

  it('keeps extra bottom padding only when an action button is laid over the card', () => {
    useThemeMock.mockReturnValue(THEMES['kinetic-depth']);
    const { rerender } = render(<FoodInfoCard food={food} />);
    expect(screen.getByTestId('food-info-content').style.paddingBottom).toBe('');

    rerender(<FoodInfoCard food={food} reserveActionSpace />);
    expect(screen.getByTestId('food-info-content').style.paddingBottom).toBe(
      `${THEMES['kinetic-depth'].spacing.padding['3xl']}px`
    );
  });

  it.each([
    ['flat', THEMES['kinetic-depth']],
    ['retro', THEMES['kinetic-retro']],
  ])('shows protein, carbs and fat values on the %s skin', (_label, theme) => {
    useThemeMock.mockReturnValue(theme);
    render(<FoodInfoCard food={food} />);

    expect(screen.getByText('Chicken breast')).toBeTruthy();
    expect(screen.getAllByText('31g')[0]).toBeTruthy();
    expect(screen.getAllByText('0g')[0]).toBeTruthy();
    expect(screen.getAllByText('4g')[0]).toBeTruthy();
  });

  it.each([THEMES['kinetic-depth'], THEMES['kinetic-retro']])(
    'keeps the secondary carousel chart compact and leaves room for its legend',
    (theme) => {
      useThemeMock.mockReturnValue(theme);
      render(<FoodInfoCard food={food} />);

      const chart = screen.getByTestId('macro-chart');
      expect(chart.style.width).toBe(`${theme.size['16']}px`);
      expect(chart.style.height).toBe(`${theme.size['16']}px`);
      expect(chart.parentElement?.className).not.toContain('h-24');
      expect(screen.getAllByText('31g')).toHaveLength(2);
      expect(screen.getAllByText('0g')).toHaveLength(2);
      expect(screen.getAllByText('4g')).toHaveLength(2);
    }
  );

  it('uses readable text and a thin accent on the passive protein readout', () => {
    const theme = THEMES['kinetic-retro'];
    useThemeMock.mockReturnValue(theme);
    render(<FoodInfoCard food={food} />);

    const tones = theme.skin.tones!;
    const proteinLabel = screen.getAllByText('P')[0];
    const probe = document.createElement('div');
    probe.style.color = theme.colors.text.primary;
    expect(proteinLabel.style.color).toBe(probe.style.color);
    probe.style.color = tones[MACRO_TONES.protein].fill;
    const readout = proteinLabel.closest<HTMLElement>('[style*="border-top-color"]');
    const accent = probe.style.color;
    probe.style.color = readout?.style.borderTopColor ?? '';
    expect(probe.style.color).toBe(accent);
    expect(readout?.style.paddingRight).toBe(readout?.style.paddingLeft);
    expect(proteinLabel.closest('[role="button"]')).toBeNull();
  });

  it('hides the real values on the retro skin in intuitive mode', () => {
    useThemeMock.mockReturnValue(THEMES['kinetic-retro']);
    mockIntuitiveEatingMode = true;
    render(<FoodInfoCard food={food} />);

    expect(screen.queryByText('31g')).toBeNull();
    expect(screen.getAllByText('0g').length).toBeGreaterThan(0);
  });

  it('signs non-zero calories and macros without signing zero when signed is enabled', () => {
    useThemeMock.mockReturnValue(THEMES['kinetic-depth']);
    const signedFood = {
      name: 'Adjustment',
      category: 'Adding 10 g',
      calories: 65,
      protein: -2.5,
      carbs: 0,
      fat: 1.2,
    };
    const { rerender } = render(
      <FoodInfoCard food={signedFood} signed showName={false} showChart={false} />
    );

    expect(screen.getByText('+65')).toBeTruthy();
    expect(screen.getByText('-2.5g')).toBeTruthy();
    expect(screen.getByText('0g')).toBeTruthy();
    expect(screen.getByText('+1.2g')).toBeTruthy();

    rerender(
      <FoodInfoCard
        food={{ ...signedFood, calories: -65 }}
        signed
        showName={false}
        showChart={false}
      />
    );
    expect(screen.getByText('-65')).toBeTruthy();

    rerender(
      <FoodInfoCard
        food={{ ...signedFood, calories: 0 }}
        signed
        showName={false}
        showChart={false}
      />
    );
    expect(screen.getByText('0')).toBeTruthy();

    mockIntuitiveEatingMode = true;
    rerender(<FoodInfoCard food={signedFood} signed showName={false} showChart={false} />);
    expect(screen.getByText('000')).toBeTruthy();
    expect(screen.getAllByText('0g')).toHaveLength(3);
    expect(screen.queryByText('+65')).toBeNull();
  });

  it('renders fiber only when its magnitude exceeds 0.05 and respects signed and intuitiveMode', () => {
    useThemeMock.mockReturnValue(THEMES['kinetic-depth']);
    const { rerender } = render(<FoodInfoCard food={{ ...food, fiber: 3.4 }} showChart={false} />);

    expect(screen.getByText('3.4g Fiber')).toBeTruthy();

    rerender(<FoodInfoCard food={{ ...food, fiber: 3.4 }} signed showChart={false} />);
    expect(screen.getByText('+3.4g Fiber')).toBeTruthy();

    rerender(<FoodInfoCard food={{ ...food, fiber: -1.5 }} signed showChart={false} />);
    expect(screen.getByText('-1.5g Fiber')).toBeTruthy();

    mockIntuitiveEatingMode = true;
    rerender(<FoodInfoCard food={{ ...food, fiber: 3.4 }} signed showChart={false} />);
    mockIntuitiveEatingMode = false;
    expect(screen.getByText('0g Fiber')).toBeTruthy();

    rerender(<FoodInfoCard food={{ ...food, fiber: 0.05 }} showChart={false} />);
    expect(screen.queryByText(/Fiber/)).toBeNull();

    rerender(<FoodInfoCard food={food} showChart={false} />);
    expect(screen.queryByText(/Fiber/)).toBeNull();
  });
});
