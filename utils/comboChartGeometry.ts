import { X_AXIS_LABEL_WIDTH } from './chartUtils';

export const COMBO_CHART_PADDING = { top: 8, bottom: 22, left: 6, right: 6 };
export const COMBO_CHART_DEFAULT_WIDTH = 300;

const MAX_BAR_WIDTH = 45;
const MAX_DOT_RADIUS = 6;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

export function getComboChartGeometry(width: number, count: number, barFill: number) {
  const { left, right } = COMBO_CHART_PADDING;
  const slot = Math.max(width - left - right, 1) / count;

  return {
    xDomain: [-0.5, count - 0.5] as [number, number],
    barWidth: clamp(slot * barFill, 1, MAX_BAR_WIDTH),
    dotRadius: clamp(slot / 2, 2, MAX_DOT_RADIUS),
    indexAt: (x: number) => clamp(Math.floor((x - left) / slot), 0, count - 1),
    labelLeft: (positionPercent: number) =>
      clamp(
        left + ((positionPercent / 100) * (count - 1) + 0.5) * slot - X_AXIS_LABEL_WIDTH / 2,
        0,
        width - X_AXIS_LABEL_WIDTH
      ),
  };
}

export function getAxisTickValues(labelCount: number, min: number, max: number) {
  if (labelCount < 2) {
    return undefined;
  }

  return Array.from({ length: labelCount }, (_, i) => min + ((max - min) * i) / (labelCount - 1));
}
