import { render } from '@testing-library/react';

import { AreaChart } from '@/components/charts/AreaChart.web';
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

const data = [
  { x: 0, a: 10 },
  { x: 1, a: 20 },
];

describe('AreaChart skin', () => {
  it.each(['kinetic-depth', 'kinetic-retro'] as const)(
    'keeps the series legend in step on %s',
    (id) => {
      const theme = THEMES[id];
      jest.mocked(useTheme).mockReturnValue(theme);
      const color = theme.colors.status.info;
      const { container, getByText } = render(
        <AreaChart
          data={data}
          series={[{ key: 'a', label: 'Series', color }]}
          interactive={false}
          peak={{ seriesKey: 'a', pointIndex: 1 }}
        />
      );
      const resolved = id === 'kinetic-retro' ? theme.skin.tones!.cyan.fill : color;

      expect(getByText('Series')).toBeTruthy();
      expect(container.innerHTML).toContain(resolved);
      if (id === 'kinetic-retro') {
        expect(container.innerHTML).toContain(theme.skin.outlineColor);
      }
    }
  );
});
