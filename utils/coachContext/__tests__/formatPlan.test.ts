import {
  formatPlan,
  PLAN_EXERCISE_LIMIT,
  type PlanExercise,
} from '@/utils/coachContext/formatPlan';

const DAY = new Date(2026, 11, 3, 9, 0, 0);

function exercise(index: number, overrides: Partial<PlanExercise> = {}): PlanExercise {
  return {
    name: `Exercise ${index}`,
    sets: 3,
    repsMin: 8,
    repsMax: 8,
    weightKg: null,
    ...overrides,
  };
}

describe('formatPlan', () => {
  it('returns null without a workout', () => {
    expect(formatPlan({ day: DAY, units: 'metric', workout: null, trainingWeek: null })).toBeNull();
  });

  it('states a scheduled workout that is not done yet, with the day label', () => {
    const text = formatPlan({
      day: DAY,
      units: 'metric',
      workout: { name: 'Push A', status: 'planned', planName: null, exercises: [] },
      trainingWeek: null,
    });

    expect(text?.short).toBe(
      'Workout plan for 2026-12-03 Thu, from the app (facts only):\n- Scheduled workout on 2026-12-03 Thu: "Push A", not done yet.'
    );
    expect(text?.long).toBe(text?.short);
  });

  it('says a finished scheduled workout is already done', () => {
    const text = formatPlan({
      day: DAY,
      units: 'metric',
      workout: { name: 'Pull B', status: 'done', planName: null, exercises: [] },
      trainingWeek: null,
    });

    expect(text?.short).toContain('"Pull B", already done.');
  });

  it('never presents a rotation or history suggestion as due', () => {
    const next = formatPlan({
      day: DAY,
      units: 'metric',
      workout: { name: 'Legs', status: 'next', planName: 'Rotation', exercises: [] },
      trainingWeek: null,
    });
    const suggested = formatPlan({
      day: DAY,
      units: 'metric',
      workout: { name: 'Legs', status: 'suggested', planName: null, exercises: [] },
      trainingWeek: null,
    });

    expect(next?.short).toContain('Next workout in their plan: "Legs"');
    expect(suggested?.short).toContain('Suggested by rotation, not in their plan: "Legs"');
    expect(next?.short).not.toMatch(/Scheduled|due/);
    expect(suggested?.short).not.toMatch(/Scheduled|due/);
  });

  it('lists exercises, reps, and loads in the long form only', () => {
    const text = formatPlan({
      day: DAY,
      units: 'metric',
      workout: {
        name: 'Push A',
        status: 'planned',
        planName: 'Upper lower',
        exercises: [
          exercise(1, { sets: 3, repsMin: 6, repsMax: 10, weightKg: 60 }),
          exercise(2, { sets: 1, repsMin: 12, repsMax: 12, weightKg: null }),
        ],
      },
      trainingWeek: null,
    });

    expect(text?.long).toContain('- Plan: "Upper lower".');
    expect(text?.long).toContain('- Planned exercise: Exercise 1, 3 sets of 6-10 at 60 kg.');
    expect(text?.long).toContain('- Planned exercise: Exercise 2, 1 set of 12.');
    expect(text?.short).not.toContain('Planned exercise');
  });

  it('shows loads in pounds on an imperial account', () => {
    const text = formatPlan({
      day: DAY,
      units: 'imperial',
      workout: {
        name: 'Push A',
        status: 'planned',
        planName: null,
        exercises: [exercise(1, { weightKg: 60 })],
      },
      trainingWeek: null,
    });

    expect(text?.long).toContain('at 132.3 lbs.');
  });

  it('caps the exercise list and says how many were left out', () => {
    const exercises = Array.from({ length: PLAN_EXERCISE_LIMIT + 2 }, (_, index) =>
      exercise(index)
    );
    const text = formatPlan({
      day: DAY,
      units: 'metric',
      workout: { name: 'Big', status: 'planned', planName: null, exercises },
      trainingWeek: null,
    });

    expect(text?.long.split('\n').filter((line) => line.includes('Planned exercise'))).toHaveLength(
      PLAN_EXERCISE_LIMIT
    );
    expect(text?.long).toContain('- 2 more planned exercises not listed.');
  });

  it('adds an active training week decision to the long form only', () => {
    const text = formatPlan({
      day: DAY,
      units: 'metric',
      workout: { name: 'Push A', status: 'planned', planName: null, exercises: [] },
      trainingWeek: { decision: 'lighter', untilDay: '2026-12-07' },
    });

    expect(text?.long).toContain(
      'they chose a lighter week in their Weekly Review (until 2026-12-07)'
    );
    expect(text?.short).not.toContain('Training week');
  });
});
