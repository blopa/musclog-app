/**
 * @jest-environment jsdom
 */

import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { SelectableResultCard } from '@/components/nutrition/mealPicker/SelectableResultCard';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  LANGUAGE_MULTIPLIERS: {},
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('lucide-react-native', () => ({
  __esModule: true,
  Check: () => require('react').createElement('svg', { 'data-icon': 'Check' }),
}));
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);

  return {
    __esModule: true,
    default: host('svg'),
    Path: host('path'),
    Polygon: host('polygon'),
    Rect: host('rect'),
  };
});

const mockedTheme = jest.mocked(useTheme);

describe.each([
  ['flat', THEMES['kinetic-depth']],
  ['plated', THEMES['kinetic-retro']],
])('SelectableResultCard on the %s skin', (_name, theme) => {
  beforeEach(() => {
    mockedTheme.mockReturnValue(theme);
  });

  const renderCard = (isSelected: boolean, onToggle = jest.fn()) =>
    render(
      <SelectableResultCard
        isSelected={isSelected}
        onToggle={onToggle}
        accessibilityRole="checkbox"
        accessibilityLabel="Oats"
        expanded={<span>amount-editor</span>}
      >
        <span>oats-row</span>
      </SelectableResultCard>
    );

  it('toggles from the row and hides the extra section until selected', () => {
    const onToggle = jest.fn();
    renderCard(false, onToggle);

    fireEvent.click(screen.getByRole('checkbox', { name: 'Oats' }));

    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(screen.getByText('oats-row')).toBeTruthy();
    expect(screen.queryByText('amount-editor')).toBeNull();
    expect(document.querySelector('[data-icon="Check"]')).toBeNull();
  });

  it('marks itself checked and shows the extra section when selected', () => {
    renderCard(true);

    expect(screen.getByText('amount-editor')).toBeTruthy();
    expect(document.querySelector('[data-icon="Check"]')).not.toBeNull();
  });
});
