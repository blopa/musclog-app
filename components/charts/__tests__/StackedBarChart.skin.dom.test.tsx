import { render } from '@testing-library/react';

import { StackedBarChart } from '@/components/charts/StackedBarChart.web';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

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

describe('StackedBarChart skin', () => {
  it('keeps the flat series colour', () => {
    const theme = THEMES['kinetic-depth'];
    jest.mocked(useTheme).mockReturnValue(theme);
    const { container } = render(
      <StackedBarChart
        data={[
          { x: 0, segments: [1, 2, 3, 4] },
          { x: 1, segments: [2, 3, 4, 5] },
        ]}
        interactive={false}
      />
    );

    expect(container.innerHTML).toContain(theme.colors.accent.primary);
  });

  it('draws the tone and outline', () => {
    const theme = THEMES['kinetic-retro'];
    jest.mocked(useTheme).mockReturnValue(theme);
    const { container } = render(
      <StackedBarChart
        data={[
          { x: 0, segments: [1, 2, 3, 4] },
          { x: 1, segments: [2, 3, 4, 5] },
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
  });
  it('keeps macro colours distinct across charts', () => {
    const theme = THEMES['kinetic-retro'];
    jest.mocked(useTheme).mockReturnValue(theme);
    const { container } = render(
      <StackedBarChart
        data={[
          { x: 0, segments: [1, 2, 3, 4] },
          { x: 1, segments: [2, 3, 4, 5] },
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
});
