import { DEFAULT_COMEBACK_STATE, type ComebackState } from '@/utils/comeback/comebackState';
import { comebackTraining } from '@/utils/comeback/comebackTraining';
import type { TimeWindow } from '@/utils/timeWindow';

const day = (n: number) => new Date(2026, 8, 1 + n).getTime();

const state = (patch: Partial<ComebackState> = {}): ComebackState => ({
  ...DEFAULT_COMEBACK_STATE,
  status: 'active',
  track: 'both',
  startedAt: day(0),
  baseBefore: day(-30),
  answers: { breakLength: '1to3m' },
  adaptive: { durationWeeks: 4, outcomes: [] },
  ...patch,
});

const met = (
  calendarWeek: number,
  extra: Partial<ComebackState['adaptive']['outcomes'][number]> = {}
) => ({
  calendarWeek,
  goal: 'workouts' as const,
  done: 3,
  target: 3,
  ...extra,
});

const NO_WINDOWS: TimeWindow[] = [];

describe('comebackTraining ramp', () => {
  it('gives the current week’s ramp during an active comeback and passes the baseline through', () => {
    const result = comebackTraining(state(), NO_WINDOWS, day(1));

    expect(result.ramp).toMatchObject({ week: 1, loadFactor: 0.8, targetRir: 4 });
    expect(result.baseBefore).toBe(day(-30));
    expect(result.startedAt).toBe(day(0));
  });

  it('moves to the next week once the last week met its target', () => {
    const result = comebackTraining(
      state({ adaptive: { durationWeeks: 4, outcomes: [met(1)] } }),
      NO_WINDOWS,
      day(8)
    );

    expect(result.ramp?.week).toBe(2);
    expect(result.ramp?.loadFactor).toBe(0.9);
  });

  it('gives no ramp when the person does not train on this focus', () => {
    const result = comebackTraining(state({ track: 'nutrition' }), NO_WINDOWS, day(1));

    expect(result.ramp).toBeNull();
    expect(result.startedAt).toBe(day(0));
  });

  it('gives no ramp before a comeback has started', () => {
    const result = comebackTraining(DEFAULT_COMEBACK_STATE, NO_WINDOWS, day(1));

    expect(result).toEqual({
      ramp: null,
      baseBefore: null,
      startedAt: null,
      hold: false,
      recoverySince: null,
    });
  });

  it('gives no ramp once the comeback has graduated', () => {
    const result = comebackTraining(
      state({ adaptive: { durationWeeks: 4, outcomes: [met(1), met(2), met(3), met(4)] } }),
      NO_WINDOWS,
      day(30)
    );

    expect(result.ramp).toBeNull();
    expect(result.hold).toBe(false);
  });

  it('keeps the final week’s ramp while recovering from a hard week after graduation', () => {
    const result = comebackTraining(
      state({
        adaptive: {
          durationWeeks: 4,
          outcomes: [met(1), met(2), met(3), met(4, { feel: 'hard', reviewedAt: day(3) })],
        },
      }),
      NO_WINDOWS,
      day(4)
    );

    expect(result.ramp).toMatchObject({ week: 4, targetRir: 2 });
    expect(result.hold).toBe(true);
    expect(result.recoverySince).toBe(day(3));
  });
});

describe('comebackTraining hold', () => {
  it('holds while the comeback is paused and keeps the paused week’s ramp', () => {
    const result = comebackTraining(
      state({ support: { pauses: [{ from: day(1), until: null }] } }),
      NO_WINDOWS,
      day(3)
    );

    expect(result.hold).toBe(true);
    expect(result.ramp?.week).toBe(1);
    expect(result.recoverySince).toBe(day(1));
  });

  it('holds when the latest week fell short of its target', () => {
    const result = comebackTraining(
      state({
        adaptive: {
          durationWeeks: 4,
          outcomes: [{ calendarWeek: 1, goal: 'workouts', done: 1, target: 3 }],
        },
      }),
      NO_WINDOWS,
      day(8)
    );

    expect(result.hold).toBe(true);
    expect(result.ramp?.week).toBe(1);
  });

  it('holds on a credited attendance even when the workouts fell short', () => {
    const result = comebackTraining(
      state({
        adaptive: {
          durationWeeks: 4,
          outcomes: [
            { calendarWeek: 1, goal: 'workouts', done: 1, target: 3, attendanceCredited: true },
          ],
        },
      }),
      NO_WINDOWS,
      day(8)
    );

    expect(result.hold).toBe(false);
  });

  it('does not hold on a fully met week with nothing else happening', () => {
    const result = comebackTraining(
      state({ adaptive: { durationWeeks: 4, outcomes: [met(1)] } }),
      NO_WINDOWS,
      day(8)
    );

    expect(result.hold).toBe(false);
    expect(result.recoverySince).toBeNull();
  });
});

describe('comebackTraining recoverySince', () => {
  it('starts at a hard week’s review and lasts for the recovery window', () => {
    const hard = state({
      adaptive: {
        durationWeeks: 4,
        outcomes: [met(1, { feel: 'hard', reviewedAt: day(5) })],
      },
    });

    expect(comebackTraining(hard, NO_WINDOWS, day(6)).recoverySince).toBe(day(5));
    expect(comebackTraining(hard, NO_WINDOWS, day(6)).hold).toBe(true);
    expect(comebackTraining(hard, NO_WINDOWS, day(20)).recoverySince).toBeNull();
  });

  it('starts when a pause ended, for the recovery window after it', () => {
    const resumed = state({
      support: { pauses: [{ from: day(-5), until: day(-1) }] },
    });

    const result = comebackTraining(resumed, NO_WINDOWS, day(2));
    expect(result.recoverySince).toBe(day(-1));
    expect(result.hold).toBe(true);
    expect(comebackTraining(resumed, NO_WINDOWS, day(20)).recoverySince).toBeNull();
  });

  it('starts at a lighter week that covers now, and ignores one that has ended', () => {
    const lighter = { from: day(-2), until: day(2) };
    expect(comebackTraining(state(), [lighter], day(1)).recoverySince).toBe(day(-2));

    const ended = { from: day(-10), until: day(-3) };
    expect(comebackTraining(state(), [ended], day(1)).recoverySince).toBeNull();
  });

  it('uses the latest of several recovery starts', () => {
    const result = comebackTraining(
      state({
        adaptive: {
          durationWeeks: 4,
          outcomes: [met(1, { feel: 'hard', reviewedAt: day(-1) })],
        },
      }),
      [{ from: day(-3), until: day(3) }],
      day(1)
    );

    expect(result.recoverySince).toBe(day(-1));
  });
});
