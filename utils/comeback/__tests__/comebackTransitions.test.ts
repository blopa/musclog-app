import {
  answersUpdatedState,
  deficitDecidedState,
  dismissedState,
  endedState,
  minimumDayKey,
  minimumDayLoggedState,
  minimumDayUndoneState,
  rampEndsAt,
  restartedState,
  startedState,
} from '@/utils/comeback/comebackTransitions';
import { DEFAULT_COMEBACK_STATE, type ComebackState } from '@/utils/comeback/comebackState';

const day = (n: number) => new Date(2026, 8, 1 + n).getTime();
const active = (patch: Partial<ComebackState> = {}): ComebackState => ({
  ...DEFAULT_COMEBACK_STATE,
  status: 'active',
  startedAt: day(0),
  baseBefore: day(0),
  ...patch,
});

describe('startedState', () => {
  it('starts on today, with the baseline cutoff at the same moment', () => {
    const next = startedState(DEFAULT_COMEBACK_STATE, {
      track: 'both',
      answers: { energy: 'low' },
      today: day(10),
    });

    expect(next).toMatchObject({
      status: 'active',
      track: 'both',
      startedAt: day(10),
      baseBefore: day(10),
      endedAt: null,
      adaptive: { durationWeeks: 4, outcomes: [] },
      answers: { energy: 'low' },
    });
  });

  it('keeps the baseline cutoff when a running comeback is started again', () => {
    const next = startedState(active({ baseBefore: day(0), startedAt: day(14) }), {
      track: 'workout',
      answers: {},
      today: day(20),
    });

    expect(next.baseBefore).toBe(day(0));
    expect(next.startedAt).toBe(day(20));
  });

  it('takes a fresh cutoff for a new comeback after an ended one', () => {
    const ended = endedState(active({ baseBefore: day(0) }), day(40));
    const next = startedState(ended, { track: 'both', answers: {}, today: day(300) });

    expect(next.baseBefore).toBe(day(300));
    expect(next.endedAt).toBeNull();
  });

  it('clears the old week outcomes and offer dismissal, and sizes the ramp from the new answers', () => {
    const next = startedState(
      active({
        adaptive: {
          durationWeeks: 4,
          outcomes: [{ calendarWeek: 1, goal: 'workouts', done: 0, target: 2 }],
        },
        offerDismissal: { at: 1, lastActivityAt: 1 },
      }),
      { track: 'both', answers: { breakLength: 'over6m' }, today: day(20) }
    );

    expect(next.adaptive).toEqual({ durationWeeks: 10, outcomes: [] });
    expect(next.offerDismissal).toBeNull();
  });
});

describe('restartedState', () => {
  it('makes today day 1 again without moving the baseline cutoff', () => {
    const next = restartedState(
      active({
        baseBefore: day(0),
        startedAt: day(14),
        adaptive: {
          durationWeeks: 6,
          outcomes: [{ calendarWeek: 1, goal: 'workouts', done: 0, target: 2 }],
        },
      }),
      day(30)
    );

    expect(next).toMatchObject({
      startedAt: day(30),
      baseBefore: day(0),
      adaptive: { durationWeeks: 6, outcomes: [] },
    });
  });

  it('keeps the minimum days and the answers', () => {
    const next = restartedState(
      active({ minimumDays: ['2026-09-02'], answers: { location: 'home' } }),
      day(30)
    );

    expect(next.minimumDays).toEqual(['2026-09-02']);
    expect(next.answers).toEqual({ location: 'home' });
  });
});

describe('endedState', () => {
  it('records when it ended and keeps the history', () => {
    const next = endedState(active({ minimumDays: ['2026-09-02'] }), day(40));

    expect(next).toMatchObject({ status: 'ended', endedAt: day(40), startedAt: day(0) });
    expect(next.minimumDays).toEqual(['2026-09-02']);
  });
});

describe('answersUpdatedState', () => {
  it('merges answers and changes nothing about the dates', () => {
    const next = answersUpdatedState(active({ answers: { energy: 'low', eating: 'out' } }), {
      answers: { energy: 'plenty' },
      track: 'nutrition',
    });

    expect(next.answers).toEqual({ energy: 'plenty', eating: 'out' });
    expect(next.track).toBe('nutrition');
    expect(next.startedAt).toBe(day(0));
  });
});

describe('dismissedState', () => {
  it('remembers which gap the offer was declined for', () => {
    expect(dismissedState(DEFAULT_COMEBACK_STATE, day(5), day(-90)).offerDismissal).toEqual({
      at: day(5),
      lastActivityAt: day(-90),
    });
  });
});

describe('minimum days', () => {
  it('logs a day once, in order', () => {
    let state = active();
    state = minimumDayLoggedState(state, day(3));
    state = minimumDayLoggedState(state, day(1));
    state = minimumDayLoggedState(state, day(3));

    expect(state.minimumDays).toEqual([minimumDayKey(day(1)), minimumDayKey(day(3))]);
  });

  it('returns the same state for a day already logged', () => {
    const state = minimumDayLoggedState(active(), day(1));

    expect(minimumDayLoggedState(state, day(1))).toBe(state);
  });

  it('caps the list at the newest days', () => {
    let state = active();
    for (let i = 0; i < 130; i++) {
      state = minimumDayLoggedState(state, day(i));
    }

    expect(state.minimumDays).toHaveLength(120);
    expect(state.minimumDays[119]).toBe(minimumDayKey(day(129)));
  });

  it('can be undone', () => {
    const state = minimumDayLoggedState(active(), day(1));

    expect(minimumDayUndoneState(state, day(1)).minimumDays).toEqual([]);
    expect(minimumDayUndoneState(active(), day(1)).minimumDays).toEqual([]);
  });
});

describe('rampEndsAt', () => {
  it('ends the ramp after its weeks from day 1', () => {
    expect(rampEndsAt(active({ adaptive: { durationWeeks: 4, outcomes: [] } }), 4)).toBe(day(28));
  });

  it('adds a week for each week that did not advance', () => {
    const held = active({
      adaptive: {
        durationWeeks: 4,
        outcomes: [{ calendarWeek: 1, goal: 'workouts', done: 0, target: 2 }],
      },
    });

    expect(rampEndsAt(held, 4)).toBe(day(35));
  });

  it('is unknown before the comeback starts', () => {
    expect(rampEndsAt(DEFAULT_COMEBACK_STATE, 4)).toBeNull();
  });
});

describe('deficitDecidedState', () => {
  it('records the answer to the week-2 offer', () => {
    expect(deficitDecidedState(active(), 'accepted').deficitDecision).toBe('accepted');
    expect(deficitDecidedState(active(), 'declined').deficitDecision).toBe('declined');
  });

  it('is asked again by a fresh start', () => {
    const decided = deficitDecidedState(active(), 'declined');
    const next = startedState(decided, { track: 'both', answers: {}, today: day(30) });

    expect(next.deficitDecision).toBeNull();
  });
});
