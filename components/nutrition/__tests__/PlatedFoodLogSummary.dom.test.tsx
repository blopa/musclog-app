import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { FoodLogDateTime } from '@/components/nutrition/FoodLogDateTime';
import { PlatedFoodLogSummary } from '@/components/nutrition/PlatedFoodLogSummary';
import { useTheme } from '@/hooks/useTheme';
import { resolveTheme, THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({
  useTheme: jest.fn(() => require('@/theme').THEMES['kinetic-retro']),
}));
jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('react-i18next', () => ({
  ...jest.requireActual('react-i18next'),
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('platework/src/utils/decorativeSvgProps', () => ({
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
  Clock: () => null,
  LucideScale: () => null,
  Utensils: () => null,
}));

function cssColor(color: string) {
  const probe = document.createElement('div');
  probe.style.color = color;
  return probe.style.color;
}

describe('PlatedFoodLogSummary', () => {
  it('shows the logged food on the slab and its meal type and portion in passive readouts', () => {
    render(
      <PlatedFoodLogSummary
        name="Penne Gorgonzola"
        mealType="Lunch"
        portion="400 g"
        dateTime="Today, 4:34 PM"
      />
    );

    const theme = THEMES['kinetic-retro'];
    const tones = theme.skin.tones!;

    expect(screen.getByText('Penne Gorgonzola').style.color).toBe(cssColor(tones.primary.ink));
    const timestamp = screen.getByTestId('food-log-date-time');
    expect(timestamp.textContent).toBe('Today, 4:34 PM');
    expect(cssColor(timestamp.style.borderLeftColor)).toBe(cssColor(theme.colors.text.secondary));
    expect(timestamp.style.backgroundColor).toBe('');
    expect(screen.getByText('Today, 4:34 PM').style.color).toBe(
      cssColor(theme.colors.text.primary)
    );
    expect(timestamp.closest('[role="button"]')).toBeNull();
    expect(timestamp.compareDocumentPosition(screen.getByText('Lunch'))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING
    );
    expect(screen.getByText('food.logDetails.mealType')).toBeTruthy();
    for (const [text, tone] of [
      ['Lunch', 'orange'],
      ['400 g', 'cyan'],
    ] as const) {
      const value = screen.getByText(text);
      expect(value.style.color).toBe(cssColor(tones.dark.ink));
      const band = value.parentElement?.parentElement?.previousElementSibling as HTMLElement;
      expect(band.style.backgroundColor).toBe(cssColor(tones[tone].fill));
      expect(value.closest('[role="button"]')).toBeNull();
    }
  });
});

describe('FoodLogDateTime with Plated off', () => {
  it('uses a muted line without a rule or panel', () => {
    const theme = resolveTheme('kinetic-retro', { isPlated: false });
    jest.mocked(useTheme).mockReturnValueOnce(theme);
    render(<FoodLogDateTime dateTime="Yesterday, 4:34 PM" />);

    const row = screen.getByTestId('food-log-date-time');
    expect(row.textContent).toBe('Yesterday, 4:34 PM');
    expect(row.style.borderLeftColor).toBe('');
    expect(row.style.backgroundColor).toBe('');
    expect(screen.getByText('Yesterday, 4:34 PM').style.color).toBe(
      cssColor(theme.colors.text.secondary)
    );
    expect(row.closest('[role="button"]')).toBeNull();
  });
});
