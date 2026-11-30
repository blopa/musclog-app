import type { Locale } from 'date-fns';
import { format } from 'date-fns';

import { getXAxisLabels, type XAxisLabel } from './chartUtils';

export type VolumeTrendPoint = { x: number; y: number };

export type VolumeTrend = {
  percentage: number;
  data: VolumeTrendPoint[];
  labels: XAxisLabel[];
};

export type VolumeTrendEntry = {
  id: string;
  date: number;
  volume: number;
};

export const EMPTY_VOLUME_TREND: VolumeTrend = { percentage: 0, data: [], labels: [] };

const CHART_HEIGHT = 100;

export function buildVolumeTrend(
  entries: VolumeTrendEntry[],
  currentId: string,
  locale: Locale
): VolumeTrend {
  const sorted = entries.filter((entry) => entry.volume > 0).sort((a, b) => a.date - b.date);
  if (sorted.length < 2) {
    return EMPTY_VOLUME_TREND;
  }

  const currentIndex = sorted.findIndex((entry) => entry.id === currentId);
  const currentVolume = currentIndex >= 0 ? sorted[currentIndex].volume : 0;
  const previousVolume = currentIndex > 0 ? sorted[currentIndex - 1].volume : 0;
  const percentage =
    previousVolume > 0 && currentIndex > 0
      ? Math.round(((currentVolume - previousVolume) / previousVolume) * 100)
      : 0;

  const volumes = sorted.map((entry) => entry.volume);
  const minVolume = Math.min(...volumes);
  const range = Math.max(...volumes) - minVolume || 1;

  const data: VolumeTrendPoint[] = sorted.map((entry, index) => ({
    x: index,
    y: ((entry.volume - minVolume) / range) * CHART_HEIGHT,
  }));

  const labels = getXAxisLabels(
    sorted.map((entry, index) => ({ x: index, date: new Date(entry.date) })),
    (x) => format(new Date(sorted[x].date), 'MMM d', { locale }),
    locale
  );

  return { percentage, data, labels };
}
