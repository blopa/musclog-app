import {
  answerAdaptiveComebackReview,
  reconcileComebackWeeks,
} from '@/utils/comeback/adaptiveComeback';
import { DEFAULT_COMEBACK_STATE } from '@/utils/comeback/comebackState';
import { startedState } from '@/utils/comeback/comebackTransitions';
import { comebackConsistency } from '@/utils/comeback/consistencyMilestones';

const day = (n: number) => new Date(2026, 8, 1 + n).getTime();

describe('comeback consistency milestones', () => {
  const start = () =>
    startedState(DEFAULT_COMEBACK_STATE, {
      track: 'workout',
      today: day(0),
      answers: { breakLength: 'over6m', daysPerWeek: 2 },
    });

  it('starts with no earned milestones', () => {
    const result = comebackConsistency(start(), { workouts: 0, foodDays: 0 });
    expect(result.programWeeks).toBe(0);
    expect(result.attendanceWeeks).toBe(0);
    expect(result.activityMilestones.every((entry) => !entry.earned)).toBe(true);
    expect(result.weekMilestones.map((entry) => entry.target)).toEqual([1, 5, 10]);
  });

  it('does not erase attendance or earned workouts when a week is missed', () => {
    const workoutAt = [day(1), day(4), day(8), day(11), day(12)];
    const first = reconcileComebackWeeks(start(), day(14), workoutAt, []);
    const later = reconcileComebackWeeks(first, day(21), workoutAt, []);
    expect(comebackConsistency(first, { workouts: 5, foodDays: 0 })).toEqual(
      comebackConsistency(later, { workouts: 5, foodDays: 0 })
    );
    expect(comebackConsistency(later, { workouts: 5, foodDays: 0 }).activityMilestones).toEqual([
      { target: 1, earned: true },
      { target: 5, earned: true },
      { target: 10, earned: false },
      { target: 20, earned: false },
    ]);
  });

  it('keeps earned attendance and advancement after hard feedback', () => {
    const first = reconcileComebackWeeks(start(), day(7), [day(1), day(4)], []);
    const hard = answerAdaptiveComebackReview(first, day(0), 1, 'hard');
    const result = comebackConsistency(hard, { workouts: 2, foodDays: 0 });
    expect(result.attendanceWeeks).toBe(1);
    expect(result.programWeeks).toBe(1);
    expect(result.weekMilestones[0].earned).toBe(true);
  });

  it('uses logged food days rather than workout counts for nutrition-only plans', () => {
    const state = startedState(DEFAULT_COMEBACK_STATE, {
      track: 'nutrition',
      today: day(0),
      answers: { breakLength: 'under1m' },
    });
    const result = comebackConsistency(state, { workouts: 20, foodDays: 1 });
    expect(result.workout).toBe(false);
    expect(result.activityCount).toBe(1);
    expect(result.activityMilestones.filter((entry) => entry.earned)).toHaveLength(1);
    expect(result.weekMilestones.map((entry) => entry.target)).toEqual([1, 2, 4]);
  });

  it('includes additional workouts in cumulative attendance without speeding up the program', () => {
    const state = reconcileComebackWeeks(
      start(),
      day(7),
      [day(1), day(2), day(3), day(4), day(5)],
      []
    );
    const result = comebackConsistency(state, { workouts: 5, foodDays: 0 });
    expect(result.activityCount).toBe(5);
    expect(result.programWeeks).toBe(1);
    expect(result.attendanceWeeks).toBe(1);
  });
});
