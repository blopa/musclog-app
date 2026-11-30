import {
  DEFAULT_REST_SECONDS,
  GET_READY_SECONDS,
  MAX_REST_SECONDS,
  MIN_REST_SECONDS,
} from '@/constants/restTimer';

export function resolveRestSeconds(
  setRestSeconds: number | null | undefined,
  defaultRestSeconds: number = DEFAULT_REST_SECONDS
): number {
  return setRestSeconds != null && setRestSeconds > 0 ? setRestSeconds : defaultRestSeconds;
}

export function clampRestSeconds(seconds: number): number {
  if (!Number.isFinite(seconds)) {
    return DEFAULT_REST_SECONDS;
  }

  return Math.min(MAX_REST_SECONDS, Math.max(MIN_REST_SECONDS, Math.round(seconds)));
}

export type RestPhase = 'resting' | 'getReady' | 'done';

export function restPhase(
  remainingSeconds: number,
  totalSeconds: number,
  headsUpSeconds: number = GET_READY_SECONDS
): RestPhase {
  if (remainingSeconds <= 0) {
    return 'done';
  }

  return headsUpSeconds > 0 && totalSeconds > headsUpSeconds && remainingSeconds <= headsUpSeconds
    ? 'getReady'
    : 'resting';
}

export type HapticBeat = 'headsUp' | 'tick' | 'done';

export const HAPTIC_TICK_SECONDS: readonly number[] = [3, 2, 1];

export function hapticBeat(
  previous: number | null,
  remaining: number,
  headsUpSeconds = 0
): HapticBeat | null {
  if (previous === null || previous === remaining) {
    return null;
  }

  if (remaining === 0) {
    return 'done';
  }

  if (HAPTIC_TICK_SECONDS.includes(remaining)) {
    return 'tick';
  }

  return headsUpSeconds > 0 && remaining === headsUpSeconds && previous > remaining
    ? 'headsUp'
    : null;
}
