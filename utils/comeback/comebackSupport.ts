import { addDays, differenceInCalendarDays, startOfDay } from 'date-fns';

import type { ComebackState } from '@/utils/comeback/comebackState';
import { progressionRules } from '@/utils/rules/progression';

export type ComebackPause = { from: number; until: number | null };
export type ComebackSupport = {
  pauses: ComebackPause[];
  maintenanceAt?: number;
  maintenanceDismissed?: boolean;
};

const localDay = (at: number) => startOfDay(new Date(at)).getTime();

export function parseComebackSupport(value: unknown): ComebackSupport | undefined {
  if (!value || typeof value !== 'object') {
    return undefined;
  }

  const raw = value as Record<string, unknown>;
  if (!Array.isArray(raw.pauses)) {
    return undefined;
  }

  const pauses: ComebackPause[] = [];
  for (const entry of raw.pauses) {
    if (!entry || typeof entry !== 'object') {
      break;
    }

    const { from, until } = entry as Record<string, unknown>;
    if (
      typeof from !== 'number' ||
      !Number.isFinite(from) ||
      (until !== null && (typeof until !== 'number' || !Number.isFinite(until) || until < from))
    ) {
      break;
    }

    const previous = pauses.at(-1);
    if (previous && (previous.until === null || previous.until > from)) {
      break;
    }

    pauses.push({ from, until });
  }

  return {
    pauses,
    ...(typeof raw.maintenanceAt === 'number' && Number.isFinite(raw.maintenanceAt)
      ? { maintenanceAt: raw.maintenanceAt }
      : {}),
    ...(raw.maintenanceDismissed === true ? { maintenanceDismissed: true } : {}),
  };
}

export function isComebackPaused(state: ComebackState): boolean {
  return state.status === 'active' && state.support?.pauses.at(-1)?.until === null;
}

export function pausedDaysAt(state: ComebackState, at: number): number {
  return (state.support?.pauses ?? []).reduce((days, pause) => {
    const end = Math.min(at, pause.until ?? at);
    return days + Math.max(0, differenceInCalendarDays(end, pause.from));
  }, 0);
}

export function activeComebackDay(state: ComebackState, at: number): number | null {
  if (state.startedAt === null) {
    return null;
  }

  const day = localDay(at);
  if (
    (state.support?.pauses ?? []).some((p) => at >= p.from && (p.until === null || at < p.until))
  ) {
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
  for (const pause of state.support?.pauses ?? []) {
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

export function recentHardComebackReview(state: ComebackState, now: number): number | null {
  const review = state.adaptive?.outcomes
    .slice()
    .reverse()
    .find((week) => week.feel === 'hard');
  if (!review) {
    return null;
  }

  const since = review.reviewedAt ?? comebackBoundary(state, review.calendarWeek * 7, now);
  const { recoveryDays } = progressionRules.comeback;
  return since !== null && since <= now && now < addDays(new Date(since), recoveryDays).getTime()
    ? since
    : null;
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
      pauses: [...(state.support?.pauses ?? []), { from: now, until: null }],
    },
  };
}

export function resumeComeback(state: ComebackState, now: number): ComebackState {
  if (!isComebackPaused(state) || !state.support) {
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

export function beginMaintenance(state: ComebackState, now: number): ComebackState {
  return {
    ...state,
    status: 'ended',
    endedAt: now,
    support: { ...state.support, pauses: state.support?.pauses ?? [], maintenanceAt: now },
  };
}

export const maintenanceWeeks = Math.ceil(progressionRules.comeback.maintenanceDays / 7);

export const offersMaintenanceReview = (week: number) =>
  week <= progressionRules.comeback.maintenanceEarlyReviewWeeks || week === maintenanceWeeks;

export function maintenanceWeek(state: ComebackState, now: number): number | null {
  const started = state.support?.maintenanceAt;
  if (state.status !== 'ended' || started === undefined || state.support?.maintenanceDismissed) {
    return null;
  }

  const days = differenceInCalendarDays(now, started);
  return days >= 0 && days < progressionRules.comeback.maintenanceDays
    ? Math.floor(days / 7) + 1
    : null;
}

export const COPING_BARRIERS = [
  'time',
  'motivation',
  'soreness',
  'energy',
  'schedule',
  'boredom',
  'illness',
  'travel',
  'elsewhere',
] as const;
export type CopingBarrier = (typeof COPING_BARRIERS)[number];
