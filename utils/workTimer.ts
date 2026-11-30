export const WORK_TIMER_DEFAULT_SECONDS = 30;
export const WORK_TIMER_MIN_SECONDS = 5;
export const WORK_TIMER_MAX_SECONDS = 600;
export const WORK_TIMER_STEP_SECONDS = 5;

export function clampWorkSeconds(seconds: number): number {
  if (!Number.isFinite(seconds)) {
    return WORK_TIMER_DEFAULT_SECONDS;
  }

  return Math.min(WORK_TIMER_MAX_SECONDS, Math.max(WORK_TIMER_MIN_SECONDS, Math.round(seconds)));
}

export function workSecondsRemaining(endAt: number | null, now: number): number {
  return endAt == null ? 0 : Math.max(0, Math.ceil((endAt - now) / 1000));
}

export const WORK_TIMER_TICK_SECONDS: readonly number[] = [3, 2, 1];

export function workTimerBeat(previous: number | null, remaining: number): 'tick' | 'done' | null {
  if (previous === null || previous === remaining) {
    return null;
  }

  if (remaining === 0) {
    return 'done';
  }

  return WORK_TIMER_TICK_SECONDS.includes(remaining) ? 'tick' : null;
}
