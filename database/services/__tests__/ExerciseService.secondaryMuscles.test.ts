import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import type ExerciseMuscle from '@/database/models/ExerciseMuscle';
import type Muscle from '@/database/models/Muscle';
import { ExerciseService, mapSecondaryMuscleName } from '@/database/services/ExerciseService';

jest.mock('@/database/adapter', () => {
  const Loki = jest.requireActual('@nozbe/watermelondb/adapters/lokijs').default;
  return {
    __esModule: true,
    default: new Loki({
      schema: jest.requireActual('@/database/schema').schema,
      migrations: jest.requireActual('@/database/migrations').migrations,
      useWebWorker: false,
      useIncrementalIndexedDB: false,
      extraLokiOptions: { autosave: false },
      _testLokiAdapter: new (require('lokijs').LokiMemoryAdapter)(),
    }),
  };
});

beforeEach(async () => {
  await database.write(async () => {
    await database.unsafeResetDatabase();
  });
});

describe('mapSecondaryMuscleName', () => {
  it('maps UI secondary muscle keys to seeded muscle names', () => {
    expect(mapSecondaryMuscleName('abs')).toBe('rectus_abdominis');
    expect(mapSecondaryMuscleName('triceps')).toBe('triceps');
    expect(mapSecondaryMuscleName('biceps')).toBe('biceps');
    expect(mapSecondaryMuscleName('forearms')).toBe('forearms');
    expect(mapSecondaryMuscleName('traps')).toBe('traps');
    expect(mapSecondaryMuscleName('glutes')).toBe('glutes');
    expect(mapSecondaryMuscleName('pectoralis_major')).toBe('pectoralis_major');
    expect(mapSecondaryMuscleName('unknown_muscle')).toBeNull();
  });
});

describe('ExerciseService.createExercise secondary muscles', () => {
  it('persists exercise_muscles rows with role = secondary, mapping abs and deduplicating', async () => {
    const exercise = await ExerciseService.createExercise(
      'Parallel Bar Dips',
      '',
      'chest',
      'bodyweight',
      'compound',
      1.0,
      undefined,
      'user',
      ['triceps', 'abs', 'triceps', 'rectus_abdominis', 'unknown_muscle']
    );

    const links = await database
      .get<ExerciseMuscle>('exercise_muscles')
      .query(Q.where('exercise_id', exercise.id), Q.where('deleted_at', Q.eq(null)))
      .fetch();

    expect(links).toHaveLength(2);
    expect(links.every((link) => link.role === 'secondary')).toBe(true);

    const linkedMuscles = await database
      .get<Muscle>('muscles')
      .query(Q.where('id', Q.oneOf(links.map((link) => link.muscleId))))
      .fetch();

    expect(linkedMuscles.map((muscle) => muscle.name).sort()).toEqual([
      'rectus_abdominis',
      'triceps',
    ]);
  });

  it('maps all modal secondary muscle keys cleanly', async () => {
    const exercise = await ExerciseService.createExercise(
      'Full Secondary Exercise',
      '',
      'back',
      'other',
      'compound',
      1.0,
      undefined,
      'user',
      ['triceps', 'biceps', 'abs', 'forearms', 'traps', 'glutes']
    );

    const links = await database
      .get<ExerciseMuscle>('exercise_muscles')
      .query(Q.where('exercise_id', exercise.id), Q.where('deleted_at', Q.eq(null)))
      .fetch();

    expect(links).toHaveLength(6);
    expect(links.every((link) => link.role === 'secondary')).toBe(true);

    const linkedMuscles = await database
      .get<Muscle>('muscles')
      .query(Q.where('id', Q.oneOf(links.map((link) => link.muscleId))))
      .fetch();

    expect(linkedMuscles.map((muscle) => muscle.name).sort()).toEqual([
      'biceps',
      'forearms',
      'glutes',
      'rectus_abdominis',
      'traps',
      'triceps',
    ]);
  });

  it('creates no exercise_muscles rows when secondaryMuscles is omitted or empty', async () => {
    const withoutParam = await ExerciseService.createExercise(
      'Bench Press',
      '',
      'chest',
      'barbell',
      'compound'
    );
    const withEmpty = await ExerciseService.createExercise(
      'Push Up',
      '',
      'chest',
      'bodyweight',
      'compound',
      1.0,
      undefined,
      'user',
      []
    );

    const links = await database.get<ExerciseMuscle>('exercise_muscles').query().fetch();
    expect(withoutParam.id).toBeTruthy();
    expect(withEmpty.id).toBeTruthy();
    expect(links).toHaveLength(0);
  });
});
