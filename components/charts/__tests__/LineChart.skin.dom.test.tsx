import { render } from '@testing-library/react';
import { addOpacityToHex } from 'platework/theme/color';

import { LineChart } from '@/components/charts/LineChart.web';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatRoundedDecimal: String }),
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
  { x: 0, y: 1 },
  { x: 1, y: 2 },
];

describe('LineChart skin', () => {
  it('keeps the existing flat chart colours', () => {
    const theme = THEMES['kinetic-depth'];
    jest.mocked(useTheme).mockReturnValue(theme);
    const { container, getByRole } = render(
      <LineChart data={data} accessibilityLabel="Trend" interactive={false} />
    );

    expect(getByRole('img', { name: 'Trend' })).toBeTruthy();
    expect(
      container.querySelector(`[style*="${addOpacityToHex(theme.colors.accent.primary, 0.3)}"]`)
    ).toBeTruthy();
    expect(container.querySelector(`[style*="${theme.colors.accent.primary}"]`)).toBeTruthy();
  });

  it('uses the tone and outline for the plotted point', () => {
    const theme = THEMES['kinetic-retro'];
    const tone = theme.skin.tones!.primary.fill;
    jest.mocked(useTheme).mockReturnValue(theme);
    const { container, getByRole } = render(
      <LineChart data={data} accessibilityLabel="Trend" interactive={false} />
    );

    expect(getByRole('img', { name: 'Trend' })).toBeTruthy();
    expect(container.querySelector(`[style*="${tone}"]`)).toBeTruthy();
    expect(container.querySelector(`[style*="${theme.skin.outlineColor}"]`)).toBeTruthy();
    expect(container.innerHTML).toContain(addOpacityToHex(tone, 0.3));
  });

  it('maps the info series to cyan and keeps raw points distinct', () => {
    const theme = THEMES['kinetic-retro'];
    const tones = theme.skin.tones!;
    jest.mocked(useTheme).mockReturnValue(theme);
    const { container } = render(
      <LineChart
        data={data}
        scatterData={data}
        lineColor={theme.colors.status.info}
        interactive={false}
      />
    );

    expect(container.innerHTML).toContain(tones.cyan.fill);
    expect(container.innerHTML).toContain(tones.primary.fill);
    expect(container.innerHTML).toContain(addOpacityToHex(tones.cyan.fill, 0.3));
  });
});
