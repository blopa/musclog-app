import { TRACKING_FOCUSES, type TrackingFocus } from '@/constants/trackingFocus';
import type { WeeklyActivity } from '@/database/services/WeeklyReviewService';
import {
  hasWeeklyActivity,
  nutritionHalfState,
  shouldShowWeeklyReviewWelcome,
  trainingHalfState,
  weeklyReviewHalves,
} from '@/utils/weeklyReviewEmptyState';

const activity = (overrides: Partial<WeeklyActivity> = {}): WeeklyActivity => ({
  workouts: 0,
  foodLogs: 0,
  weighIns: 0,
  everWorkout: false,
  everFood: false,
  ...overrides,
});

describe('weekly review half states', () => {
  it('treats a brand-new user as a first-timer on both halves', () => {
    expect(trainingHalfState(activity())).toBe('first');
    expect(nutritionHalfState(activity())).toBe('first');
    expect(hasWeeklyActivity(activity(), 'both')).toBe(false);
  });

  it('tells a week off apart from never having logged', () => {
    const weekOff = activity({ everWorkout: true, everFood: true });
    expect(trainingHalfState(weekOff)).toBe('weekOff');
    expect(nutritionHalfState(weekOff)).toBe('weekOff');
  });

  it('gives each half its own state when only one has data', () => {
    const onlyWorkouts = activity({ workouts: 2, everWorkout: true });
    expect(trainingHalfState(onlyWorkouts)).toBe('data');
    expect(nutritionHalfState(onlyWorkouts)).toBe('first');

    const onlyFood = activity({ foodLogs: 4, everFood: true });
    expect(trainingHalfState(onlyFood)).toBe('first');
    expect(nutritionHalfState(onlyFood)).toBe('data');
  });

  it('a lone weigh-in makes the week reviewable but leaves nutrition without meals', () => {
    const weighInOnly = activity({ weighIns: 1 });
    expect(hasWeeklyActivity(weighInOnly, 'both')).toBe(true);
    expect(nutritionHalfState(weighInOnly)).toBe('first');
  });
});

describe('hasWeeklyActivity by focus', () => {
  it('ignores the other activity', () => {
    expect(hasWeeklyActivity(activity({ workouts: 2 }), 'nutrition')).toBe(false);
    expect(hasWeeklyActivity(activity({ foodLogs: 2 }), 'workout')).toBe(false);
    expect(hasWeeklyActivity(activity({ workouts: 2 }), 'workout')).toBe(true);
    expect(hasWeeklyActivity(activity({ foodLogs: 2 }), 'nutrition')).toBe(true);
  });

  it('counts a weigh-in under every focus', () => {
    for (const focus of TRACKING_FOCUSES) {
      expect(hasWeeklyActivity(activity({ weighIns: 1 }), focus)).toBe(true);
    }
  });

  it('keeps both as before', () => {
    expect(hasWeeklyActivity(activity({ workouts: 1 }), 'both')).toBe(true);
    expect(hasWeeklyActivity(activity({ foodLogs: 1 }), 'both')).toBe(true);
  });

  it('holds the welcome back for activity the focus hides', () => {
    expect(
      shouldShowWeeklyReviewWelcome({
        seen: false,
        activity: activity({ workouts: 1 }),
        viewingLatest: true,
        focus: 'nutrition',
      })
    ).toBe(false);
  });
});

describe('shouldShowWeeklyReviewWelcome', () => {
  const withData = activity({ workouts: 1, foodLogs: 3, everWorkout: true, everFood: true });

  it('waits for something to review', () => {
    expect(
      shouldShowWeeklyReviewWelcome({
        seen: false,
        activity: activity(),
        viewingLatest: true,
        focus: 'both',
      })
    ).toBe(false);
  });

  it('shows once there is data on either half or both', () => {
    for (const week of [withData, activity({ workouts: 1 }), activity({ foodLogs: 1 })]) {
      expect(
        shouldShowWeeklyReviewWelcome({
          seen: false,
          activity: week,
          viewingLatest: true,
          focus: 'both',
        })
      ).toBe(true);
    }
  });

  it('never shows again once seen, nor over a past review', () => {
    expect(
      shouldShowWeeklyReviewWelcome({
        seen: true,
        activity: withData,
        viewingLatest: true,
        focus: 'both',
      })
    ).toBe(false);
    expect(
      shouldShowWeeklyReviewWelcome({
        seen: false,
        activity: withData,
        viewingLatest: false,
        focus: 'both',
      })
    ).toBe(false);
  });
});

describe('weeklyReviewHalves', () => {
  const cases: {
    focus: TrackingFocus;
    everWorkout: boolean;
    hasGoal: boolean;
    intuitive: boolean;
    expected: { training: boolean; nutrition: boolean };
  }[] = [];

  for (const focus of TRACKING_FOCUSES) {
    for (const everWorkout of [false, true]) {
      for (const hasGoal of [false, true]) {
        for (const intuitive of [false, true]) {
          cases.push({
            focus,
            everWorkout,
            hasGoal,
            intuitive,
            expected: {
              training: focus !== 'nutrition' && everWorkout,
              nutrition: focus !== 'workout' && hasGoal && !intuitive,
            },
          });
        }
      }
    }
  }

  it.each(cases)(
    'focus=$focus everWorkout=$everWorkout hasGoal=$hasGoal intuitive=$intuitive => $expected',
    ({ focus, everWorkout, hasGoal, intuitive, expected }) => {
      expect(weeklyReviewHalves(focus, { everWorkout, hasGoal, intuitive })).toEqual(expected);
    }
  );
});
