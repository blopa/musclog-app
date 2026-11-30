import type { Units } from '@/constants/settings';

import { displayDistanceToMeters } from './unitConversion';

export interface CardioDraftInput {
  distance: number;
  hours: number;
  minutes: number;
  seconds: number;
  units: Units;
}

export interface CardioDraft {
  distanceM: number;
  durationS: number;
  isValid: boolean;
}

const SECONDS_PER_DAY = 24 * 60 * 60;

export function buildCardioDraft({
  distance,
  hours,
  minutes,
  seconds,
  units,
}: CardioDraftInput): CardioDraft {
  const clean = (value: number) => (Number.isFinite(value) && value > 0 ? value : 0);
  const durationS = Math.round(clean(hours) * 3600 + clean(minutes) * 60 + clean(seconds));
  const distanceM = displayDistanceToMeters(clean(distance), units);
  return {
    distanceM,
    durationS,
    isValid: distanceM > 0 && durationS > 0 && durationS <= SECONDS_PER_DAY,
  };
}
