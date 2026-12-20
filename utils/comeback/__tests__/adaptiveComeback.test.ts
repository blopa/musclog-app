import {
  answerAdaptiveComebackReview,
  reconcileComebackWeeks,
  settleGraduatedComeback,
} from '@/utils/comeback/adaptiveComeback';
import {
  comebackDuration,
  comebackPhase,
  comebackWeek,
  currentWorkoutRamp,
} from '@/utils/comeback/comebackProgram';
import {
  DEFAULT_COMEBACK_STATE,
  parseComebackState,
  serializeComebackState,
} from '@/utils/comeback/comebackState';
import { maintenanceWeek } from '@/utils/comeback/comebackSupport';
import { rampEndsAt, startedState } from '@/utils/comeback/comebackTransitions';

const day = (n: number) => new Date(2026, 8, 1 + n).getTime();
const start = (track: 'workout' | 'nutrition' | 'both' = 'workout') =>
  startedState(DEFAULT_COMEBACK_STATE, {
    today: day(0),
    track,
    answers: { breakLength: 'over6m', daysPerWeek: 2 },
  });

describe('adaptive comeback', () => {
  it.each([
    ['under1m', 4],
    ['1to3m', 6],
    ['3to6m', 8],
    ['over6m', 10],
  ] as const)('recommends %s -> %i weeks', (breakLength, weeks) => {
    const state = startedState(DEFAULT_COMEBACK_STATE, {
      today: day(0),
      track: 'workout',
      answers: { breakLength },
    });
    expect(comebackDuration(state)).toBe(weeks);
    expect(currentWorkoutRamp(state, day(0))?.week).toBe(1);
  });

  it('does not progress or graduate simply because time passed', () => {
    const state = reconcileComebackWeeks(start(), day(140), [], []);
    expect(comebackWeek(state, day(140))).toBe(1);
    expect(comebackPhase(state, day(140))).toBe('ramp');
    expect(rampEndsAt(state, 10)).toBe(day(210));
    expect(reconcileComebackWeeks(state, day(140), [], [])).toBe(state);
  });

  it('holds a partial week, then advances from actual attendance', () => {
    const state = reconcileComebackWeeks(
      start(),
      day(21),
      [day(2), day(8), day(11), day(16), day(20)],
      []
    );
    expect(comebackWeek(state, day(21))).toBe(3);
    expect(state.adaptive?.outcomes.map((week) => week.workoutCount)).toEqual([1, 2, 2]);
    expect(rampEndsAt(state, 10)).toBe(day(77));
    expect(parseComebackState(serializeComebackState(state))).toEqual(state);
  });

  it('counts exact week boundaries once and never counts a partial week', () => {
    const state = reconcileComebackWeeks(start(), day(7), [day(0), day(7)], []);
    expect(state.adaptive?.outcomes.map((week) => week.workoutCount)).toEqual([1]);
    expect(comebackWeek(state, day(7))).toBe(1);
  });

  it('keeps already earned advancement after hard feedback and ignores stale answers', () => {
    const state = reconcileComebackWeeks(start(), day(7), [day(1), day(3)], []);
    const held = answerAdaptiveComebackReview(state, day(0), 1, 'hard');
    expect(comebackWeek(held, day(7))).toBe(2);
    expect(rampEndsAt(held, 10)).toBe(day(70));
    expect(answerAdaptiveComebackReview(held, day(0), 1, 'hard')).toBe(held);
    expect(answerAdaptiveComebackReview(state, day(-1), 1, 'hard')).toBe(state);
  });

  it('graduates after ten successful weeks, not before', () => {
    const workouts = Array.from({ length: 10 }, (_, i) => [day(i * 7 + 1), day(i * 7 + 4)]).flat();
    const before = reconcileComebackWeeks(start(), day(69), workouts, []);
    expect(comebackPhase(before, day(69))).toBe('ramp');
    const after = reconcileComebackWeeks(before, day(70), workouts, []);
    expect(comebackPhase(after, day(70))).toBe('graduated');
    expect(currentWorkoutRamp(after, day(70))).toBeNull();
    expect(comebackPhase(answerAdaptiveComebackReview(after, day(0), 10, 'hard'), day(70))).toBe(
      'graduated'
    );
  });

  it('credits a backfilled workout against the saved target, without undoing earned advancement', () => {
    const initial = reconcileComebackWeeks(start(), day(7), [day(2)], []);
    const newTarget = { ...initial, answers: { ...initial.answers, daysPerWeek: 3 } };
    const backfilled = reconcileComebackWeeks(newTarget, day(8), [day(2), day(4)], []);
    expect(backfilled.adaptive?.outcomes[0]).toMatchObject({ workoutTarget: 2, workoutCount: 2 });
    expect(comebackWeek(backfilled, day(8))).toBe(2);

    const edited = reconcileComebackWeeks(backfilled, day(9), [day(2)], []);
    expect(edited.adaptive?.outcomes[0]).toMatchObject({
      workoutCount: 1,
      attendanceCredited: true,
    });
    expect(comebackWeek(edited, day(9))).toBe(2);
    expect(parseComebackState(serializeComebackState(edited))).toEqual(edited);
    expect(reconcileComebackWeeks(edited, day(9), [day(2)], [])).toBe(edited);
  });

  it('uses distinct food logging days for nutrition-only and training for combined plans', () => {
    const food = [day(1), day(1), day(2), day(3)];
    expect(comebackWeek(reconcileComebackWeeks(start('nutrition'), day(7), [], food), day(7))).toBe(
      2
    );
    expect(
      comebackWeek(reconcileComebackWeeks(start('nutrition'), day(7), [day(1), day(3)], []), day(7))
    ).toBe(1);
    expect(
      comebackWeek(reconcileComebackWeeks(start('both'), day(7), [day(1), day(3)], []), day(7))
    ).toBe(2);
  });

  it.each([
    [0, 4],
    [1, 3],
  ])('keeps a legacy comeback in the week it had reached (week shift %i)', (weekShift, reached) => {
    const legacy = {
      ...DEFAULT_COMEBACK_STATE,
      status: 'active' as const,
      startedAt: day(0),
      track: 'workout' as const,
      answers: { daysPerWeek: 3 },
      weekShift,
    };
    const twiceAWeek = [day(1), day(3), day(8), day(10), day(15), day(17)];
    const state = reconcileComebackWeeks(legacy, day(21), twiceAWeek, []);
    expect(comebackWeek(state, day(21))).toBe(reached);
    expect(parseComebackState(serializeComebackState(state))).toEqual(state);
    expect(comebackWeek(reconcileComebackWeeks(state, day(28), twiceAWeek, []), day(28))).toBe(
      reached
    );
  });

  it('migrates unfinished legacy plans at their original duration', () => {
    const legacy = {
      ...DEFAULT_COMEBACK_STATE,
      status: 'active' as const,
      startedAt: day(0),
      track: 'workout' as const,
    };
    const state = reconcileComebackWeeks(legacy, day(14), [day(1), day(3)], []);
    expect(comebackDuration(state)).toBe(4);
    expect(comebackWeek(state, day(14))).toBe(3);
    expect(reconcileComebackWeeks(legacy, day(28), [], [])).toBe(legacy);
  });
});

describe('a graduated comeback', () => {
  const graduated = () => {
    const workouts = Array.from({ length: 10 }, (_, i) => [day(i * 7 + 1), day(i * 7 + 4)]).flat();
    return reconcileComebackWeeks(start(), day(70), workouts, []);
  };

  it('stays open for a week so the last check-in can be answered', () => {
    const state = graduated();
    expect(settleGraduatedComeback(state, day(76))).toBe(state);
  });

  it('then moves to maintenance, dated from the day it graduated', () => {
    const settled = settleGraduatedComeback(graduated(), day(77));
    expect(settled).toMatchObject({
      status: 'ended',
      endedAt: day(70),
      support: { maintenanceAt: day(70) },
    });
    expect(maintenanceWeek(settled, day(77))).toBe(2);
    expect(maintenanceWeek(settleGraduatedComeback(graduated(), day(200)), day(200))).toBeNull();
  });

  it('leaves a running comeback alone', () => {
    const state = reconcileComebackWeeks(start(), day(14), [], []);
    expect(settleGraduatedComeback(state, day(400))).toBe(state);
  });
});
