import type { Locale } from 'date-fns';
import { format } from 'date-fns';
import { enUS } from 'date-fns/locale/en-US';
import { formatAppDecimal } from 'platework/src/utils/formatAppNumber';
import { roundToDecimalPlaces } from 'platework/src/utils/roundDecimal';
import { Dimensions } from 'react-native';

import i18n from '@/lang/lang';

export interface XAxisLabel {
  label: string;
  positionPercent: number;
}

export interface YAxisLabel {
  label: string;
  yDomainValue: number;
}

export const MAX_X_LABELS = 6;
export const X_AXIS_LABEL_WIDTH = 40;
export const X_AXIS_LABEL_OFFSET = 20;
const X_AXIS_LABEL_MIN_GAP = X_AXIS_LABEL_WIDTH + 4;
const X_AXIS_GUTTERS = 150;

export function maxXLabelsForWidth(windowWidth: number): number {
  const plotWidth = windowWidth - X_AXIS_GUTTERS;
  const fitting = Math.floor(plotWidth / X_AXIS_LABEL_MIN_GAP) + 1;
  return Math.max(2, Math.min(MAX_X_LABELS, fitting));
}

export const X_AXIS_LABEL_EDGE_MARGIN_WEB = 20;

export function getXAxisLabelEdgeMargin(positionPercent: number, edgeOffset: number): number {
  if (positionPercent === 0) {
    return edgeOffset;
  }

  if (positionPercent === 100) {
    return -edgeOffset;
  }

  return 0;
}

export function getXAxisLabels<T extends { x: number }>(
  data: T[],
  formatFn?: (x: number) => string,
  locale: Locale = enUS,
  windowWidth: number = Dimensions.get('window').width
): XAxisLabel[] {
  if (data.length === 0) {
    return [];
  }

  if (data.length === 1) {
    return [
      {
        label: formatFn ? formatFn(data[0].x) : format(new Date(data[0].x), 'MMM d', { locale }),
        positionPercent: 50,
      },
    ];
  }

  const formatLabel = formatFn || ((x: number) => format(new Date(x), 'MMM d', { locale }));
  const maxLabels = maxXLabelsForWidth(windowWidth);

  if (data.length <= maxLabels) {
    return data.map((d, i) => ({
      label: formatLabel(d.x),
      positionPercent: (i / (data.length - 1)) * 100,
    }));
  }

  const lastIndex = data.length - 1;

  return pickEvenLabelIndices(data.length, maxLabels).map((index) => ({
    label: formatLabel(data[index].x),
    positionPercent: (index / lastIndex) * 100,
  }));
}

const MAX_LABEL_GAP_RATIO = 1.5;

function pickEvenLabelIndices(count: number, maxLabels: number): number[] {
  const lastIndex = count - 1;

  for (let labelCount = maxLabels; labelCount > 2; labelCount--) {
    const step = lastIndex / (labelCount - 1);
    const indices = Array.from({ length: labelCount }, (_, i) => Math.round(i * step));
    const gaps = indices.slice(1).map((index, i) => index - indices[i]);
    if (Math.max(...gaps) / Math.min(...gaps) <= MAX_LABEL_GAP_RATIO) {
      return indices;
    }
  }

  return [0, lastIndex];
}

const SINGLE_POINT_X_PADDING_MS = 86400000;

export function getTimeSeriesXDomain<T extends { x: number }>(data: T[]): [number, number] {
  if (data.length === 0) {
    return [0, 1];
  }

  const first = data[0].x;
  const last = data[data.length - 1].x;
  if (first === last) {
    return [first - SINGLE_POINT_X_PADDING_MS, last + SINGLE_POINT_X_PADDING_MS];
  }

  return [first, last];
}

export function getPaddedYDomain<T extends { y: number }>(
  data: T[],
  emptyDomain: [number, number] = [0, 100]
): [number, number] {
  if (data.length === 0) {
    return emptyDomain;
  }

  const values = data.map((d) => d.y);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const padding = (max - min) * 0.15 || max * 0.1 || 10;

  return [Math.max(0, min - padding), max + padding];
}

export function getYAxisLabels(
  min: number,
  max: number,
  count: number = 3,
  formatFn?: (v: number) => string
): YAxisLabel[] {
  if (count <= 0) {
    return [];
  }

  const labels: YAxisLabel[] = [];
  const range = max - min;
  const step = count > 1 ? range / (count - 1) : 0;
  const locale = i18n.resolvedLanguage ?? i18n.language;
  const formatValue =
    formatFn ||
    ((v: number) => {
      const rounded = roundToDecimalPlaces(v, 1);
      return formatAppDecimal(locale, rounded, 1);
    });

  for (let i = 0; i < count; i++) {
    const value = min + i * step;
    labels.push({
      label: formatValue(value),
      yDomainValue: value,
    });
  }

  return labels.reverse();
}

const NICE_STEPS = [1, 2, 2.5, 5, 10];
const MIN_ZERO_BASED_AXIS_MAX = 100;

export function getZeroBasedAxisTicks(maxValue: number): number[] {
  const max = Math.max(maxValue, MIN_ZERO_BASED_AXIS_MAX);
  const rough = max / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = NICE_STEPS.find((candidate) => candidate * magnitude >= rough)! * magnitude;

  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}

export function getPaddedAxisTicks(min: number, max: number): [number, number, number] {
  const margin = Math.max((max - min) / 2, 1);
  const low = Math.max(0, Math.floor(min - margin));
  const rawHigh = Math.ceil(max + margin);
  const high = rawHigh + ((rawHigh - low) % 2);

  return [low, (low + high) / 2, high];
}
