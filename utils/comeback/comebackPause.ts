import { addDays, differenceInCalendarDays, startOfDay } from 'date-fns';

import type { ComebackState } from '@/utils/comeback/comebackState';

const localDay = (at: number) => startOfDay(new Date(at)).getTime();

export function isComebackPaused(state: ComebackState): boolean {
  return state.status === 'active' && state.support.pauses.at(-1)?.until === null;
}

export function pausedDaysAt(state: ComebackState, at: number): number {
  return state.support.pauses.reduce((days, pause) => {
    const end = Math.min(at, pause.until ?? at);
    return days + Math.max(0, differenceInCalendarDays(end, pause.from));
  }, 0);
}

export function activeComebackDay(state: ComebackState, at: number): number | null {
  if (state.startedAt === null) {
    return null;
  }

  const day = localDay(at);
  if (state.support.pauses.some((p) => at >= p.from && (p.until === null || at < p.until))) {
    return null;
  }

  return differenceInCalendarDays(day, state.startedAt) - pausedDaysAt(state, day);
}

/** Convert the active-day boundary back to a real local calendar date.
 * A pause at the boundary belongs to the following week. */
export function comebackBoundary(
  state: ComebackState,
  activeDays: number,
  now: number
): number | null {
  if (state.startedAt === null) {
    return null;
  }

  let boundary = addDays(new Date(state.startedAt), activeDays).getTime();
  for (const pause of state.support.pauses) {
    if (pause.from >= boundary) {
      break;
    }

    boundary = addDays(
      new Date(boundary),
      Math.max(0, differenceInCalendarDays(pause.until ?? now, pause.from))
    ).getTime();
  }

  return boundary;
}

export function pauseComeback(state: ComebackState, now: number): ComebackState {
  if (
    state.status !== 'active' ||
    state.endedAt !== null ||
    state.startedAt === null ||
    isComebackPaused(state)
  ) {
    return state;
  }

  return {
    ...state,
    support: {
      ...state.support,
      pauses: [...state.support.pauses, { from: now, until: null }],
    },
  };
}

export function resumeComeback(state: ComebackState, now: number): ComebackState {
  if (!isComebackPaused(state)) {
    return state;
  }

  const last = state.support.pauses.at(-1)!;
  return {
    ...state,
    support: {
      ...state.support,
      pauses: [...state.support.pauses.slice(0, -1), { ...last, until: Math.max(last.from, now) }],
    },
  };
}
