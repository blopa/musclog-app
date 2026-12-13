import { render } from '@testing-library/react';

import { MultipleLinesChart } from '@/components/charts/MultipleLinesChart.web';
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

it.each(['kinetic-depth', 'kinetic-retro'] as const)(
  'matches each line to its legend on %s',
  (id) => {
    const theme = THEMES[id];
    jest.mocked(useTheme).mockReturnValue(theme);
    const color = theme.colors.status.info;
    const { container, getByText } = render(
      <MultipleLinesChart
        data={[
          { x: 0, a: 10 },
          { x: 1, a: 20 },
        ]}
        series={[{ key: 'a', label: 'Series', color }]}
        interactive={false}
      />
    );
    const resolved = id === 'kinetic-retro' ? theme.skin.tones!.cyan.fill : color;

    expect(getByText('Series')).toBeTruthy();
    expect(container.innerHTML).toContain(resolved);
  }
);
