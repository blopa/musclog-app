import { render } from '@testing-library/react';

import { BarChart } from '@/components/charts/BarChart.web';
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

describe('BarChart skin', () => {
  it('keeps the flat series colour', () => {
    const theme = THEMES['kinetic-depth'];
    jest.mocked(useTheme).mockReturnValue(theme);
    const { container } = render(
      <BarChart
        data={[
          { x: 0, y: 1 },
          { x: 1, y: 2 },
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
      <BarChart
        data={[
          { x: 0, y: 1 },
          { x: 1, y: 2 },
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
});
