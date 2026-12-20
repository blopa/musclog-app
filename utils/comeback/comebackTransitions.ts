import { format } from 'date-fns';

import {
  completedComebackWeeks,
  recommendedComebackWeeks,
  weekShiftAfterCheckpoint,
} from '@/utils/comeback/comebackProgram';
import {
  type ComebackAnswers,
  type ComebackCheckpointWeek,
  type ComebackFeel,
  type ComebackState,
  type ComebackTrack,
  DEFAULT_COMEBACK_STATE,
} from '@/utils/comeback/comebackState';
import { comebackBoundary } from '@/utils/comeback/comebackSupport';

const MAX_MINIMUM_DAYS = 120;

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
    support: undefined,
    status: 'active',
    track: input.track,
    startedAt: input.today,
    baseBefore: running ? current.baseBefore : input.today,
    endedAt: null,
    weekShift: 0,
    answers: input.answers,
    adaptive: { durationWeeks: recommendedComebackWeeks(input.answers), outcomes: [] },
    checkpoints: [],
    offerDismissal: null,
    deficitDecision: null,
  };
}

export function restartedState(current: ComebackState, today: number): ComebackState {
  return {
    ...current,
    support: undefined,
    status: 'active',
    startedAt: today,
    endedAt: null,
    weekShift: 0,
    adaptive: {
      durationWeeks: current.adaptive?.durationWeeks ?? recommendedComebackWeeks(current.answers),
      outcomes: [],
    },
    checkpoints: [],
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

export function checkpointAnsweredState(
  current: ComebackState,
  week: ComebackCheckpointWeek,
  feel: ComebackFeel,
  now: number
): ComebackState {
  const others = current.checkpoints.filter((checkpoint) => checkpoint.week !== week);

  return {
    ...current,
    weekShift: weekShiftAfterCheckpoint(current.weekShift, feel, week),
    checkpoints: [...others, { week, at: now, feel }].sort((a, b) => a.week - b.week),
  };
}

export function deficitDecidedState(
  current: ComebackState,
  decision: 'accepted' | 'declined'
): ComebackState {
  return { ...current, deficitDecision: decision };
}

export function clearedState(): ComebackState {
  return parseDefault();
}

function parseDefault(): ComebackState {
  return {
    ...DEFAULT_COMEBACK_STATE,
    answers: {},
    checkpoints: [],
    minimumDays: [],
  };
}

export function rampEndsAt(state: ComebackState, rampWeeks: number): number | null {
  if (state.startedAt === null) {
    return null;
  }

  const repeats = state.adaptive
    ? state.adaptive.outcomes.length - completedComebackWeeks(state)
    : state.weekShift;
  return comebackBoundary(state, (rampWeeks + repeats) * 7, Date.now());
}
