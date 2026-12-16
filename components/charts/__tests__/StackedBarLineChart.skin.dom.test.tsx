import { render } from '@testing-library/react';

import { StackedBarLineChart } from '@/components/charts/StackedBarLineChart.web';
import { useTheme } from '@/hooks/useTheme';
import { resolveTheme, THEMES } from '@/theme';
import { THEME_IDS } from '@/theme.registry';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatRoundedDecimal: String, formatInteger: String }),
}));
jest.mock('@/context/ChartTooltipContext', () => ({
  useChartTooltip: () => ({
    registerChart: jest.fn(),
    unregisterChart: jest.fn(),
    notifyChartActive: jest.fn(),
    tooltipPosition: 'left',
  }),
}));

describe('StackedBarLineChart skin', () => {
  it('keeps the flat series colour', () => {
    const theme = THEMES['kinetic-depth'];
    jest.mocked(useTheme).mockReturnValue(theme);
    const { container, getByText } = render(
      <StackedBarLineChart
        data={[
          { x: 0, segments: [1, 2, 3, 4], lineValue: 80 },
          { x: 1, segments: [2, 3, 4, 5], lineValue: 90 },
        ]}
        interactive={false}
      />
    );

    expect(container.innerHTML).toContain(theme.colors.accent.primary);
    expect(getByText('Total')).toBeTruthy();
    expect(getByText('Avg Heart Rate')).toBeTruthy();
  });

  it('draws the tone and outline', () => {
    const theme = THEMES['kinetic-retro'];
    jest.mocked(useTheme).mockReturnValue(theme);
    const { container, getByText } = render(
      <StackedBarLineChart
        data={[
          { x: 0, segments: [1, 2, 3, 4], lineValue: 80 },
          { x: 1, segments: [2, 3, 4, 5], lineValue: 90 },
        ]}
        interactive={false}
      />
    );

    expect(container.innerHTML).toContain(theme.skin.tones!.primary.fill);
    expect(
      container.querySelector(
        `[style*="stroke: ${theme.skin.outlineColor}"][style*="stroke-width: ${theme.skin.outline.regular}"]`
      )
    ).toBeTruthy();
    expect(getByText('Total')).toBeTruthy();
    expect(getByText('Avg Heart Rate')).toBeTruthy();
  });
  it('keeps macro colours distinct across charts', () => {
    const theme = THEMES['kinetic-retro'];
    jest.mocked(useTheme).mockReturnValue(theme);
    const { container } = render(
      <StackedBarLineChart
        data={[
          { x: 0, segments: [1, 2, 3, 4], lineValue: 80 },
          { x: 1, segments: [2, 3, 4, 5], lineValue: 90 },
        ]}
        stackColors={[
          theme.colors.macros.protein.bg,
          theme.colors.macros.carbs.bg,
          theme.colors.macros.fat.bg,
          theme.colors.macros.fiber.bg,
        ]}
        interactive={false}
      />
    );

    expect(container.innerHTML).toContain(theme.skin.tones!.lilac.fill);
    expect(container.innerHTML).toContain(theme.skin.tones!.primary.fill);
    expect(container.innerHTML).toContain(theme.skin.tones!.yellow.fill);
    expect(container.innerHTML).toContain(theme.skin.tones!.pink.fill);
  });

  it.each(THEME_IDS)('draws %s with the plated style switched on', (themeId) => {
    jest.mocked(useTheme).mockReturnValue(resolveTheme(themeId, { isPlated: true }));
    const { getByText } = render(
      <StackedBarLineChart
        data={[
          { x: 0, segments: [1, 2, 3, 4], lineValue: 80 },
          { x: 1, segments: [2, 3, 4, 5], lineValue: 90 },
        ]}
        interactive={false}
      />
    );

    expect(getByText('Avg Heart Rate')).toBeTruthy();
  });
});
