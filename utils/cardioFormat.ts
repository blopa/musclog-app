import { formatAppDecimal, formatAppInteger } from 'platework/src/utils/formatAppNumber';

import type { Units } from '@/constants/settings';

import {
  getDistanceUnitLabel,
  metersToDisplayDistance,
  paceSecondsPerDisplayUnit,
} from './unitConversion';

export function formatDistance(locale: string, distanceM: number, units: Units): string {
  const value = formatAppDecimal(locale, metersToDisplayDistance(distanceM, units), 2);
  return `${value} ${getDistanceUnitLabel(units)}`;
}

export function formatMinutesSeconds(locale: string, totalSeconds: number): string {
  const rounded = Math.max(0, Math.round(totalSeconds));
  const minutes = Math.floor(rounded / 60);
  const seconds = rounded % 60;
  return `${formatAppInteger(locale, minutes)}:${formatAppInteger(locale, seconds, {
    minimumIntegerDigits: 2,
  })}`;
}

export function formatPace(
  locale: string,
  distanceM: number,
  durationS: number,
  units: Units
): string | null {
  const seconds = paceSecondsPerDisplayUnit(distanceM, durationS, units);
  if (seconds === null) {
    return null;
  }

  return `${formatMinutesSeconds(locale, seconds)} /${getDistanceUnitLabel(units)}`;
}
