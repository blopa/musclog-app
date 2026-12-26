/**
 * @jest-environment jsdom
 */
import { fireEvent, render, screen } from '@testing-library/react';

import { ActivityDayGrid } from '@/components/charts/ActivityDayGrid';
import { ChartTooltipProvider } from '@/context/ChartTooltipContext';
import { useTheme } from '@/hooks/useTheme';
import { resolveTheme } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US' },
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));
jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement, useEffect } = jest.requireActual('react');

  return {
    ...actual,
    View: ({ onLayout, ...props }: { onLayout?: (event: unknown) => void }) => {
      useEffect(() => {
        onLayout?.({ nativeEvent: { layout: { width: 180 } } });
      }, [onLayout]);

      return createElement(actual.View, props);
    },
  };
});

describe('ActivityDayGrid', () => {
  it('fills each column from top to bottom before moving right', () => {
    jest.mocked(useTheme).mockReturnValue(resolveTheme('kinetic-scope', { isPlated: false }));

    render(
      <ChartTooltipProvider>
        <ActivityDayGrid
          columns={10}
          dayCount={30}
          days={[]}
          describeValue={() => 'rest'}
          endDate={new Date(2026, 11, 30, 12)}
          title="Workouts"
        />
      </ChartTooltipProvider>
    );

    const cells = screen.getAllByRole('button');
    const columns = new Map<Element | null, (string | null)[]>();
    cells.forEach((cell) => {
      const labels = columns.get(cell.parentElement) ?? [];
      columns.set(cell.parentElement, [...labels, cell.getAttribute('aria-label')]);
    });

    expect(cells).toHaveLength(30);
    expect([...columns.values()]).toEqual(
      Array.from({ length: 10 }, (_, column) =>
        [1, 2, 3].map((row) => `Dec ${column * 3 + row}: rest`)
      )
    );

    fireEvent.click(cells[0]);
    expect(screen.getByRole('heading', { name: 'Dec 1: rest' })).toBeTruthy();
  });
});
