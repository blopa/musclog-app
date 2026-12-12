import { getPaddedAxisTicks, getZeroBasedAxisTicks } from '../chartUtils';
import {
  COMBO_CHART_PADDING,
  getAxisTickValues,
  getComboChartGeometry,
} from '../comboChartGeometry';

describe('getComboChartGeometry', () => {
  it.each([
    [222, 14],
    [662, 14],
    [222, 90],
    [222, 1],
  ])('keeps bars apart and inside a %ipx plot with %i points', (width, count) => {
    const { barWidth, indexAt } = getComboChartGeometry(width, count, 0.65);
    const { left, right } = COMBO_CHART_PADDING;
    const slot = (width - left - right) / count;

    expect(barWidth).toBeLessThanOrEqual(Math.max(slot, 1));
    expect(indexAt(left + slot / 2)).toBe(0);
    expect(indexAt(width - right - slot / 2)).toBe(count - 1);
  });

  it('keeps the first and last labels inside the plot', () => {
    const { labelLeft } = getComboChartGeometry(222, 30, 0.65);

    expect(labelLeft(0)).toBe(0);
    expect(labelLeft(100)).toBe(182);
  });

  it('spaces grid lines like the labels', () => {
    expect(getAxisTickValues(3, 0, 1500)).toEqual([0, 750, 1500]);
    expect(getAxisTickValues(1, 0, 1500)).toBeUndefined();
  });
});

describe('chart axis ticks', () => {
  it.each([
    [1300, [0, 500, 1000, 1500]],
    [2600, [0, 1000, 2000, 3000]],
    [0, [0, 25, 50, 75, 100]],
  ])('covers %i with even steps', (max, ticks) => {
    expect(getZeroBasedAxisTicks(max)).toEqual(ticks);
  });

  it('pads a narrow range around the values', () => {
    expect(getPaddedAxisTicks(174.2, 174.6)).toEqual([173, 175, 177]);
    expect(getPaddedAxisTicks(0, 0)).toEqual([0, 1, 2]);
  });
});
