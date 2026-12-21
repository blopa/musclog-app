import { format } from 'date-fns';

import { comebackBoundary } from '@/utils/comeback/comebackPause';
import { completedComebackWeeks, recommendedComebackWeeks } from '@/utils/comeback/comebackProgram';
import {
  type ComebackAnswers,
  type ComebackState,
  type ComebackTrack,
  MAX_MINIMUM_DAYS,
} from '@/utils/comeback/comebackState';

export const minimumDayKey = (day: number): string => format(new Date(day), 'yyyy-MM-dd');

export type StartInput = {
  track: ComebackTrack;
  answers: ComebackAnswers;
  today: number;
};

export function startedState(current: ComebackState, input: StartInput): ComebackState {
  const running = current.status === 'active' && current.baseBefore !== null;

  return {
    ...current,
    support: { pauses: [] },
    status: 'active',
    track: input.track,
    startedAt: input.today,
    baseBefore: running ? current.baseBefore : input.today,
    endedAt: null,
    answers: input.answers,
    adaptive: { durationWeeks: recommendedComebackWeeks(input.answers), outcomes: [] },
    offerDismissal: null,
    deficitDecision: null,
  };
}

export function restartedState(current: ComebackState, today: number): ComebackState {
  return {
    ...current,
    support: { pauses: [] },
    status: 'active',
    startedAt: today,
    endedAt: null,
    adaptive: { durationWeeks: current.adaptive.durationWeeks, outcomes: [] },
  };
}

export function endedState(current: ComebackState, now: number): ComebackState {
  return { ...current, status: 'ended', endedAt: now };
}

export function answersUpdatedState(
  current: ComebackState,
  patch: { track?: ComebackTrack; answers: ComebackAnswers }
): ComebackState {
  return {
    ...current,
    track: patch.track ?? current.track,
    answers: { ...current.answers, ...patch.answers },
  };
}

export function dismissedState(
  current: ComebackState,
  now: number,
  lastActivityAt: number
): ComebackState {
  return { ...current, offerDismissal: { at: now, lastActivityAt } };
}

export function minimumDayLoggedState(current: ComebackState, day: number): ComebackState {
  const key = minimumDayKey(day);
  if (current.minimumDays.includes(key)) {
    return current;
  }

  return {
    ...current,
    minimumDays: [...current.minimumDays, key].sort().slice(-MAX_MINIMUM_DAYS),
  };
}

export function minimumDayUndoneState(current: ComebackState, day: number): ComebackState {
  const key = minimumDayKey(day);

  return current.minimumDays.includes(key)
    ? { ...current, minimumDays: current.minimumDays.filter((entry) => entry !== key) }
    : current;
}

export function deficitDecidedState(
  current: ComebackState,
  decision: 'accepted' | 'declined'
): ComebackState {
  return { ...current, deficitDecision: decision };
}

export function rampEndsAt(state: ComebackState, now: number): number | null {
  if (state.startedAt === null) {
    return null;
  }

  const repeats = state.adaptive.outcomes.length - completedComebackWeeks(state);
  return comebackBoundary(state, (state.adaptive.durationWeeks + repeats) * 7, now);
}
