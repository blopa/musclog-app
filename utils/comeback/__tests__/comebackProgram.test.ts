import { closedComebackWeeks } from '@/utils/comeback/adaptiveComeback';
import {
  COMEBACK_MAX_LOAD_FACTOR,
  comebackPhase,
  comebackWeek,
  currentWorkoutRamp,
  isLongBreak,
  latestComebackReview,
  outcomeMeetsTarget,
  workoutRamp,
} from '@/utils/comeback/comebackProgram';
import {
  type ComebackState,
  type ComebackWeekOutcome,
  DEFAULT_COMEBACK_STATE,
} from '@/utils/comeback/comebackState';

const day = (n: number) => new Date(2026, 8, 1 + n).getTime();

const active = (patch: Partial<ComebackState> = {}): ComebackState => ({
  ...DEFAULT_COMEBACK_STATE,
  status: 'active',
  startedAt: day(0),
  ...patch,
});

const week = (
  calendarWeek: number,
  patch: Partial<ComebackWeekOutcome> = {}
): ComebackWeekOutcome => ({
  calendarWeek,
  goal: 'workouts',
  done: 2,
  target: 2,
  attendanceCredited: true,
  ...patch,
});

const advancing = (count: number) => Array.from({ length: count }, (_, index) => week(index + 1));

const withOutcomes = (outcomes: ComebackWeekOutcome[], durationWeeks = 4) =>
  active({ adaptive: { durationWeeks, outcomes } });

describe('closed weeks', () => {
  it('counts a week closed every seven calendar days from day 1', () => {
    const state = active();
    expect(closedComebackWeeks(state, day(0))).toBe(0);
    expect(closedComebackWeeks(state, day(6))).toBe(0);
    expect(closedComebackWeeks(state, day(7))).toBe(1);
    expect(closedComebackWeeks(state, day(27))).toBe(3);
    expect(closedComebackWeeks(state, day(28))).toBe(4);
  });

  it('is not thrown off by a clock change inside the window', () => {
    const start = new Date(2026, 9, 20).getTime();
    const later = new Date(2026, 9, 27).getTime();

    expect(closedComebackWeeks(active({ startedAt: start }), later)).toBe(1);
  });
});

describe('comebackWeek', () => {
  it('is null before a comeback has started', () => {
    expect(comebackWeek(DEFAULT_COMEBACK_STATE)).toBeNull();
  });

  it('is the week after the last one that advanced', () => {
    expect(comebackWeek(withOutcomes([]))).toBe(1);
    expect(comebackWeek(withOutcomes(advancing(2)))).toBe(3);
  });

  it('does not advance on a week that did not meet its goal', () => {
    expect(comebackWeek(withOutcomes([week(1, { done: 0, attendanceCredited: false })]))).toBe(1);
  });

  it('never reports a week past the ramp', () => {
    expect(comebackWeek(withOutcomes(advancing(9)))).toBe(5);
  });
});

describe('comebackPhase', () => {
  it('is none until a comeback starts', () => {
    expect(comebackPhase(DEFAULT_COMEBACK_STATE, day(3))).toBe('none');
    expect(comebackPhase(active({ startedAt: null }), day(3))).toBe('none');
  });

  it('is ramp until the weeks of the ramp have advanced, then graduated', () => {
    expect(comebackPhase(withOutcomes(advancing(3)), day(21))).toBe('ramp');
    expect(comebackPhase(withOutcomes(advancing(4)), day(28))).toBe('graduated');
  });

  it('does not graduate just because time passed', () => {
    expect(comebackPhase(active({ startedAt: day(-90) }), day(0))).toBe('ramp');
    expect(currentWorkoutRamp(active({ startedAt: day(-90) }), day(0))?.week).toBe(1);
  });

  it('does not graduate on a held week', () => {
    const held = withOutcomes([...advancing(3), week(4, { done: 0, attendanceCredited: false })]);
    expect(comebackPhase(held, day(28))).toBe('ramp');
  });

  it('is ended once the person ends it, whatever the date', () => {
    expect(comebackPhase(active({ status: 'ended' }), day(3))).toBe('ended');
    expect(comebackPhase(active({ endedAt: day(2) }), day(3))).toBe('ended');
  });

  it('is maintenance while the maintenance period runs after an ended comeback', () => {
    const ended = active({
      status: 'ended',
      endedAt: day(2),
      support: { pauses: [], maintenanceAt: day(2) },
    });
    expect(comebackPhase(ended, day(3))).toBe('maintenance');
  });
});

describe('outcome helpers', () => {
  it('meets a target by count or by the person reporting the goal met', () => {
    expect(outcomeMeetsTarget(week(1, { done: 2, target: 2 }))).toBe(true);
    expect(outcomeMeetsTarget(week(1, { done: 1, target: 2 }))).toBe(false);
    expect(outcomeMeetsTarget(week(1, { done: 0, target: 2, reportedGoalMet: true }))).toBe(true);
  });

  it('finds the latest week still waiting for a review', () => {
    expect(latestComebackReview(withOutcomes(advancing(1)))).toEqual({
      startedAt: day(0),
      week: week(1),
    });
    expect(
      latestComebackReview(withOutcomes([week(1, { feel: 'right', reviewedAt: day(7) })]))
    ).toBeNull();
    expect(latestComebackReview(DEFAULT_COMEBACK_STATE)).toBeNull();
  });

  it('marks only the long breaks', () => {
    expect(isLongBreak({ breakLength: '1to3m' })).toBe(false);
    expect(isLongBreak({ breakLength: '3to6m' })).toBe(true);
    expect(isLongBreak({ breakLength: 'over6m' })).toBe(true);
    expect(isLongBreak({})).toBe(false);
  });
});

describe('workoutRamp', () => {
  it('starts gentler the longer the break was', () => {
    const factor = (breakLength: 'under1m' | '1to3m' | '3to6m' | 'over6m') =>
      workoutRamp({ breakLength }, 1)?.loadFactor;

    expect(factor('under1m')).toBe(0.9);
    expect(factor('1to3m')).toBe(0.8);
    expect(factor('3to6m')).toBe(0.7);
    expect(factor('over6m')).toBe(0.6);
  });

  it('assumes a moderate break when it was not asked', () => {
    expect(workoutRamp({}, 1)?.loadFactor).toBe(0.8);
  });

  it('follows the research shape: 4 → 3 → 3 → 2 reps in reserve, sets 2 → 2 → 3 → plan', () => {
    const weeks = [1, 2, 3, 4].map((week) => workoutRamp({ breakLength: '3to6m' }, week));

    expect(weeks.map((w) => w?.targetRir)).toEqual([4, 3, 3, 2]);
    expect(weeks.map((w) => w?.maxWorkingSets)).toEqual([2, 2, 3, null]);
    expect(weeks.map((w) => w?.loadFactor)).toEqual([0.7, 0.8, 0.9, 0.95]);
  });

  it('never asks for the full pre-break load, even after a short break', () => {
    for (const week of [1, 2, 3, 4]) {
      expect(workoutRamp({ breakLength: 'under1m' }, week)?.loadFactor).toBeLessThanOrEqual(
        COMEBACK_MAX_LOAD_FACTOR
      );
    }
  });

  it('never decreases week over week', () => {
    for (const breakLength of ['under1m', '1to3m', '3to6m', 'over6m'] as const) {
      const factors = [1, 2, 3, 4].map((week) => workoutRamp({ breakLength }, week)!.loadFactor);
      expect(factors).toEqual([...factors].sort((a, b) => a - b));
    }
  });

  it('keeps a single working set in week one when energy is low', () => {
    expect(workoutRamp({ energy: 'low' }, 1)?.maxWorkingSets).toBe(1);
    expect(workoutRamp({ energy: 'low' }, 2)?.maxWorkingSets).toBe(2);
  });

  it('is null outside the ramp', () => {
    expect(workoutRamp({}, 0)).toBeNull();
    expect(workoutRamp({}, 5)).toBeNull();
    expect(workoutRamp({}, 1.5)).toBeNull();
  });
});

describe('personalized workout ramp', () => {
  it('spreads the same stages across a longer ramp', () => {
    const weeks = Array.from({ length: 10 }, (_, i) =>
      workoutRamp({ breakLength: 'over6m' }, i + 1, 10)!
    );
    expect(weeks.map((week) => week.targetRir)).toEqual([4, 4, 4, 3, 3, 3, 3, 3, 2, 2]);
    expect(weeks.slice(0, 3).map((week) => week.maxWorkingSets)).toEqual([1, 1, 1]);
    expect(weeks[9].maxWorkingSets).toBeNull();
    expect(workoutRamp({}, 11, 10)).toBeNull();
  });
});

describe('currentWorkoutRamp', () => {
  it('uses the week after the advancing ones', () => {
    expect(currentWorkoutRamp(withOutcomes(advancing(1)), day(14))?.week).toBe(2);
  });

  it('is null when no comeback is running', () => {
    expect(currentWorkoutRamp(DEFAULT_COMEBACK_STATE, day(3))).toBeNull();
    expect(currentWorkoutRamp(active({ status: 'ended' }), day(3))).toBeNull();
  });
});
