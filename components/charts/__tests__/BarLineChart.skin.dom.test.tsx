import { render } from '@testing-library/react';

import { BarLineChart } from '@/components/charts/BarLineChart.web';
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

describe('BarLineChart skin', () => {
  it('keeps the flat series colour', () => {
    const theme = THEMES['kinetic-depth'];
    jest.mocked(useTheme).mockReturnValue(theme);
    const { container, getByText } = render(
      <BarLineChart
        data={[
          { x: 0, steps: 100, heartRate: 80 },
          { x: 1, steps: 200, heartRate: 90 },
        ]}
        interactive={false}
      />
    );

    expect(container.innerHTML).toContain(theme.colors.accent.primary);
    expect(getByText('Steps Taken')).toBeTruthy();
    expect(getByText('Avg Heart Rate')).toBeTruthy();
  });

  it('draws the tone and outline', () => {
    const theme = THEMES['kinetic-retro'];
    jest.mocked(useTheme).mockReturnValue(theme);
    const { container, getByText } = render(
      <BarLineChart
        data={[
          { x: 0, steps: 100, heartRate: 80 },
          { x: 1, steps: 200, heartRate: 90 },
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
    expect(getByText('Steps Taken')).toBeTruthy();
    expect(getByText('Avg Heart Rate')).toBeTruthy();
  });

  it.each(THEME_IDS)('draws %s with the plated style switched on', (themeId) => {
    jest.mocked(useTheme).mockReturnValue(resolveTheme(themeId, { isPlated: true }));
    const { getByText } = render(
      <BarLineChart
        data={[
          { x: 0, steps: 100, heartRate: 80 },
          { x: 1, steps: 200, heartRate: 90 },
        ]}
        interactive={false}
      />
    );

    expect(getByText('Avg Heart Rate')).toBeTruthy();
  });
});
