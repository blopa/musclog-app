import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { AdditionalNutritionCard } from '@/components/cards/AdditionalNutritionCard';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));

jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));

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

const useThemeMock = useTheme as jest.Mock;

const rows = [
  { key: 'fiber', label: 'Fiber', value: '3g' },
  { key: 'zinc', label: 'Zinc', value: '1.25mg' },
];

describe('AdditionalNutritionCard skin', () => {
  it.each([
    ['flat', THEMES['kinetic-depth']],
    ['retro', THEMES['kinetic-retro']],
  ])('shows the title, labels and values on the %s skin', (_label, theme) => {
    useThemeMock.mockReturnValue(theme);
    render(<AdditionalNutritionCard title="Additional nutrition" rows={rows} />);

    expect(screen.getByText('Additional nutrition')).toBeTruthy();
    expect(screen.getByText('Fiber')).toBeTruthy();
    expect(screen.getByText('3g')).toBeTruthy();
    expect(screen.getByText('Zinc')).toBeTruthy();
    expect(screen.getByText('1.25mg')).toBeTruthy();
  });

  it.each([
    ['flat', THEMES['kinetic-depth']],
    ['retro', THEMES['kinetic-retro']],
  ])('shows the loading label alone on the %s skin', (_label, theme) => {
    useThemeMock.mockReturnValue(theme);
    render(<AdditionalNutritionCard loadingLabel="Loading details" />);

    expect(screen.getByText('Loading details')).toBeTruthy();
  });

  it('takes the title ink from the retro cyan tone', () => {
    useThemeMock.mockReturnValue(THEMES['kinetic-retro']);
    render(<AdditionalNutritionCard title="Additional nutrition" rows={rows} />);

    const tones = THEMES['kinetic-retro'].skin.tones;
    const title = screen.getByText('Additional nutrition');
    const probe = document.createElement('div');
    probe.style.color = tones?.cyan?.ink ?? '';
    expect(title.style.color).toBe(probe.style.color);
  });
});
