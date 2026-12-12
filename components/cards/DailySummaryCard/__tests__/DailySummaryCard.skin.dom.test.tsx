import { render } from '@testing-library/react';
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
jest.mock('@/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({ fontStyle: 'italic' }) }));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({ formatEnergy: String, unitLabel: 'kcal' }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatInteger: String, formatDecimal: String }),
}));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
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
      <DailySummaryCard calories={{ consumed: 500, remaining: 1500, goal: 2000 }} />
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

describe('DailySummaryCard loading', () => {
  it('keeps the card layout, hidden from assistive tech, with a bar over each figure', () => {
    jest.mocked(useTheme).mockReturnValue(THEMES['kinetic-depth']);
    const { container, getByText } = render(
      <DailySummaryCard isLoading calories={{ consumed: 500, remaining: 1500, goal: 2000 }} />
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
