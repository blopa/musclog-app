import { describe, expect, it } from 'vitest';

import { customExercise, settings, setUp, workout } from './fakes/rows';

const BENCH = 'fx-Barbell_Bench_Press_-_Medium_Grip';
const SQUAT = 'fx-Barbell_Squat';

const squats = (id: string, day: string) =>
  workout(id, day, { exercises: [{ exerciseId: SQUAT, sets: [{}] }] });

describe('get_workouts', () => {
  it('lists the newest workouts first', async () => {
    const { claude, phone } = await setUp('ana');
    await phone.sync([
      squats('b', '2026-01-10'),
      squats('c', '2026-01-14'),
      squats('a', '2025-11-02'),
    ]);

    const result = await claude.call('get_workouts');

    expect(result.workouts.map(({ day }: any) => day)).toEqual([
      '2026-01-14',
      '2026-01-10',
      '2025-11-02',
    ]);
    expect(result).toMatchObject({
      weight_unit: 'kg',
      looked_back_to: '2025-11-02',
      may_have_older: false,
    });
  });

  it('shows only performed working sets and drops exercises without any', async () => {
    const { claude, phone } = await setUp('ana');
    await phone.sync([
      workout('a', '2026-01-10', {
        log: { notes: 'Felt good', total_volume: 500 },
        exercises: [
          {
            exerciseId: BENCH,
            notes: 'Paused',
            sets: [
              { weight: 40, reps: 10, set_type: 'warmup' },
              { weight: 80, reps: 5, rir_recorded: true, reps_in_reserve: 2 },
              { weight: 80, reps: 4, reps_in_reserve: 0 },
              { weight: 80, reps: 3, completion_status: 'skipped' },
              { weight: 80, reps: 2, completion_status: 'planned' },
            ],
          },
          { exerciseId: SQUAT, sets: [{ completion_status: 'planned' }] },
        ],
      }),
    ]);

    const { workouts } = await claude.call('get_workouts');

    expect(workouts).toEqual([
      {
        day: '2026-01-10',
        time: '18:00',
        name: 'Upper body',
        minutes: 65,
        notes: 'Felt good',
        volume: 500,
        exercises: [
          {
            name: 'Barbell Bench Press - Medium Grip',
            notes: 'Paused',
            sets: [
              { weight: 80, reps: 5, reps_in_reserve: 2 },
              { weight: 80, reps: 4 },
            ],
          },
        ],
      },
    ]);
  });

  it('names a custom exercise from its own document', async () => {
    const { claude, phone } = await setUp('ana');
    await phone.sync([
      customExercise('my-exercise', 'Sandbag carry'),
      workout('a', '2026-01-10', {
        exercises: [{ exerciseId: 'my-exercise', sets: [{}] }],
      }),
    ]);

    const { workouts } = await claude.call('get_workouts');

    expect(workouts[0].exercises[0].name).toBe('Sandbag carry');
  });

  it('keeps only the exercises that match the words', async () => {
    const { claude, phone } = await setUp('ana');
    await phone.sync([
      squats('only-squats', '2026-01-12'),
      workout('both', '2026-01-10', {
        exercises: [
          { exerciseId: SQUAT, sets: [{}] },
          { exerciseId: BENCH, sets: [{}] },
        ],
      }),
    ]);

    const { workouts } = await claude.call('get_workouts', { exercise: 'Bench PRESS' });

    expect(workouts.map(({ day }: any) => day)).toEqual(['2026-01-10']);
    expect(workouts[0].exercises.map(({ name }: any) => name)).toEqual([
      'Barbell Bench Press - Medium Grip',
    ]);
  });

  it('shows only workouts before before_day', async () => {
    const { claude, phone } = await setUp('ana');
    await phone.sync([squats('a', '2026-01-09'), squats('b', '2026-01-10')]);

    const { workouts } = await claude.call('get_workouts', { before_day: '2026-01-10' });

    expect(workouts.map(({ day }: any) => day)).toEqual(['2026-01-09']);
  });

  it('stops at the limit and says there may be older ones', async () => {
    const { claude, phone } = await setUp('ana');
    await phone.sync([
      squats('a', '2026-01-08'),
      squats('b', '2026-01-09'),
      squats('c', '2026-01-10'),
    ]);

    const result = await claude.call('get_workouts', { limit: 2 });

    expect(result.workouts.map(({ day }: any) => day)).toEqual(['2026-01-10', '2026-01-09']);
    expect(result).toMatchObject({ looked_back_to: '2026-01-09', may_have_older: true });
  });

  it('shows the activity and distance of a cardio log without sets', async () => {
    const { claude, phone } = await setUp('ana');
    await phone.sync([
      workout('run', '2026-01-10', {
        log: {
          workout_name: 'Morning run',
          type: 'cardio',
          activity: 'running',
          distance_m: 5230,
          total_volume: 0,
        },
      }),
    ]);

    const { workouts } = await claude.call('get_workouts');

    expect(workouts).toEqual([
      {
        day: '2026-01-10',
        time: '18:00',
        name: 'Morning run',
        activity: 'running',
        distance_km: 5.2,
        minutes: 65,
        exercises: [],
      },
    ]);
  });

  it('answers weights and volume in pounds for an imperial account', async () => {
    const { claude, phone } = await setUp('ana');
    await phone.sync([
      settings({ unit_system: 'imperial' }),
      workout('a', '2026-01-10', {
        log: { total_volume: 500 },
        exercises: [{ exerciseId: SQUAT, sets: [{ weight: 100 }] }],
      }),
    ]);

    const result = await claude.call('get_workouts');

    expect(result.weight_unit).toBe('lb');
    expect(result.workouts[0].volume).toBe(1102.31);
    expect(result.workouts[0].exercises[0].sets).toEqual([{ weight: 220.46, reps: 5 }]);
  });
});
