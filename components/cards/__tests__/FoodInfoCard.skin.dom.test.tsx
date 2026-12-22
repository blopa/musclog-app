import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { FoodInfoCard } from '@/components/cards/FoodInfoCard';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';
import { MACRO_TONES } from '@/utils/skin';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));

jest.mock('@/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));

jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({ formatEnergy: String, unitLabel: 'kcal' }),
}));

jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    formatInteger: String,
    formatRoundedDecimal: (value: number) => String(value),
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
    render(<FoodInfoCard food={food} intuitiveMode />);

    expect(screen.queryByText('31g')).toBeNull();
    expect(screen.getAllByText('0g').length).toBeGreaterThan(0);
  });
});
