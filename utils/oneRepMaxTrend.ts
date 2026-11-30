import type { Units } from '@/constants/settings';

import { displayWeightKgNumeric } from './formatDisplayWeight';

export const MIN_ONE_REP_MAX_TREND_POINTS = 2;

export type OneRepMaxTrendPoint = { x: number; y: number };

export type OneRepMaxTrendSummary =
  | { kind: 'none' }
  | { kind: 'steady'; sessions: number }
  | { kind: 'up' | 'down'; sessions: number; changeKg: number };

export function summarizeOneRepMaxTrend(
  data: OneRepMaxTrendPoint[],
  units: Units
): OneRepMaxTrendSummary {
  if (data.length < MIN_ONE_REP_MAX_TREND_POINTS) {
    return { kind: 'none' };
  }

  const changeKg = data[data.length - 1].y - data[0].y;
  const sessions = data.length;

  if (displayWeightKgNumeric(Math.abs(changeKg), units) === 0) {
    return { kind: 'steady', sessions };
  }

  return { kind: changeKg > 0 ? 'up' : 'down', sessions, changeKg: Math.abs(changeKg) };
}
