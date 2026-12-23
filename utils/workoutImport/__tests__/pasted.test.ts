import type { Units } from '@/constants/settings';
import type { ParsedWorkout } from '@/utils/coachAI';

import { pastedWorkoutsToImport } from '../pasted';

const NOW = new Date(2026, 5, 15, 12, 0);

const workout = (overrides: Partial<ParsedWorkout> = {}): ParsedWorkout => ({
  title: 'Push',
  date: '2026-06-01',
  exercises: [{ name: 'Bench Press', sets: [{ reps: 5, weight: 80 }] }],
  ...overrides,
});

const parse = (workouts: ParsedWorkout[], units: Units = 'metric') => {
  const result = pastedWorkoutsToImport(workouts, NOW, units);
  if (!result.ok) {
    throw new Error(result.failure);
  }

  return result;
};

describe('pastedWorkoutsToImport', () => {
  it('turns a parsed workout into an unrated session in kilograms', () => {
    const result = parse([workout({ duration: 45, description: ' felt good ' })]);

    expect(result).toMatchObject({ source: 'pasted', weightUnitStated: true, skipped: [] });
    expect(result.sessions[0]).toMatchObject({
      source: 'pasted',
      name: 'Push',
      day: '2026-06-01',
      startMinutes: null,
      durationSeconds: 2700,
      notes: 'felt good',
      cardio: [],
    });
    expect(result.sessions[0].exercises[0].sets).toEqual([
      {
        setType: 'normal',
        reps: 5,
        weightKg: 80,
        rpe: null,
        durationSeconds: null,
        distanceM: null,
      },
    ]);
  });

  it.each([
    ['metric', undefined, 225],
    ['imperial', undefined, 102.058],
    ['imperial', 'none', 102.058],
    ['imperial', 'kg', 225],
    ['imperial', 'kgs', 225],
    ['metric', 'lbs', 102.058],
    ['metric', 'lb', 102.058],
    ['metric', 'LB', 102.058],
    ['metric', 'pounds', 102.058],
  ] as const)('reads a weight on a %s account with unit %s', (units, weightUnit, weightKg) => {
    const result = parse(
      [
        workout({
          exercises: [
            {
              name: 'Bench Press',
              sets: [
                {
                  reps: 5,
                  weight: 225,
                  weightUnit:
                    weightUnit as ParsedWorkout['exercises'][number]['sets'][number]['weightUnit'],
                },
              ],
            },
          ],
        }),
      ],
      units
    );

    expect(result.sessions[0].exercises[0].sets[0].weightKg).toBeCloseTo(weightKg, 2);
  });

  it('keeps a time of day only when the date text has one', () => {
    expect(parse([workout({ date: '2026-06-01 18:30' })]).sessions[0].startMinutes).toBe(1110);
  });

  it('reports bad, missing and future dates and empty workouts instead of dropping them', () => {
    const result = parse([
      workout({
        date: 'yesterday',
        exercises: [
          {
            name: 'Bench Press',
            sets: [
              { reps: 5, weight: 80 },
              { reps: 5, weight: 85 },
            ],
          },
        ],
      }),
      workout({ date: '' }),
      workout({ date: '2026-06-30' }),
      workout({ exercises: [] }),
      workout(),
    ]);

    expect(result.sessions).toHaveLength(1);
    expect(result.skipped).toEqual([
      { line: 1, reason: 'badDate' },
      { line: 2, reason: 'badDate' },
      { line: 3, reason: 'futureDate' },
      { line: 4, reason: 'noExercise' },
    ]);
  });

  it('never makes a session out of a workout with nothing usable', () => {
    const empty = workout({
      exercises: [
        { name: 'Squat', sets: [] },
        { name: 'Deadlift', sets: [{ reps: 0, weight: 0 }] },
      ],
    });
    const result = parse([empty, workout()]);

    expect(result.sessions).toHaveLength(1);
    expect(result.skipped).toEqual([
      { line: 1, reason: 'nothingMeasured' },
      { line: 1, reason: 'nothingMeasured' },
    ]);
    expect(pastedWorkoutsToImport([empty], NOW, 'metric')).toEqual({
      ok: false,
      failure: 'noRows',
    });
    expect(pastedWorkoutsToImport([], NOW, 'metric')).toEqual({ ok: false, failure: 'empty' });
  });

  it('skips sets with impossible numbers', () => {
    const result = parse([
      workout({
        exercises: [
          {
            name: 'Squat',
            sets: [
              { reps: -1, weight: 50 },
              { reps: 5, weight: 5000 },
              { reps: Number.NaN, weight: 50 },
              { reps: 5, weight: 100 },
            ],
          },
        ],
      }),
    ]);

    expect(result.sessions[0].exercises[0].sets).toHaveLength(1);
    expect(result.skipped.map((row) => row.reason)).toEqual([
      'outOfRange',
      'outOfRange',
      'outOfRange',
    ]);
  });

  it('merges two blocks of the same exercise in one session', () => {
    const result = parse([
      workout({
        exercises: [
          { name: 'Squat', sets: [{ reps: 5, weight: 100 }] },
          { name: 'Squat', muscleGroup: 'legs', sets: [{ reps: 3, weight: 110 }] },
        ],
      }),
    ]);

    expect(result.sessions[0].exercises).toHaveLength(1);
    expect(result.sessions[0].exercises[0]).toMatchObject({ category: 'legs' });
    expect(result.sessions[0].exercises[0].sets).toHaveLength(2);
  });

  it('gives the same keys every time, and numbers duplicates', () => {
    const keys = () => parse([workout(), workout()]).sessions.map((session) => session.importKey);
    const [first, second] = keys();

    expect(first).toMatch(/^pasted:[0-9a-f]{16}$/);
    expect(second).toBe(`${first}-2`);
    expect(keys()).toEqual([first, second]);
  });
});
