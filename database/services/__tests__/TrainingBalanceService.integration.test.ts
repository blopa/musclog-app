import type Exercise from '@/database/models/Exercise';
import type NutritionGoal from '@/database/models/NutritionGoal';
import type User from '@/database/models/User';
import type WorkoutLog from '@/database/models/WorkoutLog';
import type WorkoutLogExercise from '@/database/models/WorkoutLogExercise';
import type WorkoutLogSet from '@/database/models/WorkoutLogSet';
import { SETTINGS } from '@/constants/settingDefinitions';
import { database } from '@/database/database-instance';
import { SettingsService } from '@/database/services/SettingsService';
import { TrainingBalanceService } from '@/database/services/TrainingBalanceService';
import { TrainingWeekRepository } from '@/database/repositories/TrainingWeekRepository';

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

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const NOW = new Date(2026, 9, 20, 12).getTime();

async function addExercise(name: string): Promise<string> {
  let id = '';
  await database.write(async () => {
    const exercise = await database.get<Exercise>('exercises').create((record) => {
      Object.assign(record._raw, { name, mechanic_type: 'compound', muscle_group: 'chest' });
    });
    id = exercise.id;
  });
  return id;
}

async function addLog(values: {
  startedAt: number;
  type?: string;
  activity?: string;
  distanceM?: number;
  completed?: boolean;
}): Promise<string> {
  let id = '';
  await database.write(async () => {
    const log = await database.get<WorkoutLog>('workout_logs').create((record) => {
      Object.assign(record._raw, {
        workout_name: values.type === 'cardio' ? 'Walk' : 'Push day',
        started_at: values.startedAt,
        completed_at: values.completed === false ? null : values.startedAt + HOUR,
        type: values.type ?? null,
        activity: values.activity ?? null,
        distance_m: values.distanceM ?? null,
        deleted_at: null,
      });
    });
    id = log.id;
  });
  return id;
}

async function addStrengthSession(startedAt: number, exerciseId: string): Promise<void> {
  const sessionId = await addLog({ startedAt });
  let blockId = '';
  await database.write(async () => {
    const block = await database
      .get<WorkoutLogExercise>('workout_log_exercises')
      .create((record) => {
        Object.assign(record._raw, {
          workout_log_id: sessionId,
          exercise_id: exerciseId,
          exercise_order: 0,
          deleted_at: null,
        });
      });
    blockId = block.id;
  });
  await database.write(async () => {
    await database.get<WorkoutLogSet>('workout_log_sets').create((record) => {
      Object.assign(record._raw, {
        log_exercise_id: blockId,
        reps: 5,
        weight: 100,
        completion_status: 'performed',
        set_type: 'working',
        reps_in_reserve: 2,
        rir_recorded: true,
        deleted_at: null,
      });
    });
  });
}

async function addUser(liftingExperience: string): Promise<void> {
  await database.write(async () => {
    await database.get<User>('users').create((record) => {
      Object.assign(record._raw, {
        lifting_experience: liftingExperience,
        sync_id: 'user-1',
        deleted_at: null,
      });
    });
  });
}

async function addCutGoal(createdAt: number, deletedAt: number | null = null): Promise<void> {
  await database.write(async () => {
    await database.get<NutritionGoal>('nutrition_goals').create((record) => {
      Object.assign(record._raw, {
        eating_phase: 'cut',
        created_at: createdAt,
        effective_until: null,
        deleted_at: deletedAt,
      });
    });
  });
}

beforeEach(async () => {
  await database.write(async () => {
    await database.unsafeResetDatabase();
  });
  jest.restoreAllMocks();
});

describe('TrainingBalanceService.fetchData', () => {
  it('includes a completed strength session in sets', async () => {
    const bench = await addExercise('Bench Press');
    const startedAt = NOW - 2 * DAY;
    await addStrengthSession(startedAt, bench);

    const data = await TrainingBalanceService.fetchData(NOW);

    expect(data.sets).toHaveLength(1);
    expect(data.sets[0]).toMatchObject({
      startedAt,
      reps: 5,
      weightKg: 100,
      exerciseName: 'Bench Press',
      rirRecorded: true,
      repsInReserve: 2,
    });
    expect(data.cardio).toEqual([]);
  });

  it('lists a completed walk with its start, end, activity and distance in cardio', async () => {
    const startedAt = NOW - 3 * DAY;
    await addLog({ startedAt, type: 'cardio', activity: 'walk', distanceM: 2000 });

    const data = await TrainingBalanceService.fetchData(NOW);

    expect(data.cardio).toEqual([
      {
        startedAt,
        completedAt: startedAt + HOUR,
        activity: 'walk',
        distanceM: 2000,
      },
    ]);
    expect(data.sets).toEqual([]);
  });

  it('leaves out a cardio log without an activity and a walk older than the recent window', async () => {
    await addLog({ startedAt: NOW - 2 * DAY, type: 'cardio', activity: undefined });
    await addLog({ startedAt: NOW - 40 * DAY, type: 'cardio', activity: 'walk', distanceM: 3000 });

    const data = await TrainingBalanceService.fetchData(NOW);

    expect(data.cardio).toEqual([]);
  });

  it('returns the lighter-week windows from TrainingWeekRepository and the given now', async () => {
    const windows = [{ from: NOW - 9 * DAY, until: NOW - 2 * DAY }];
    const spy = jest.spyOn(TrainingWeekRepository, 'lighterWeekWindows').mockResolvedValue(windows);

    const data = await TrainingBalanceService.fetchData(NOW);

    expect(spy).toHaveBeenCalledTimes(1);
    expect(data.lighterWindows).toEqual(windows);
    expect(data.now).toBe(NOW);
  });

  it('assumes a beginner who is not cutting when nothing is stored', async () => {
    const data = await TrainingBalanceService.fetchData(NOW);

    expect(data.experience).toBe('beginner');
    expect(data.cutWindows).toEqual([]);
  });

  it('returns the lifting experience of the stored user', async () => {
    await addUser('advanced');

    const data = await TrainingBalanceService.fetchData(NOW);

    expect(data.experience).toBe('advanced');
  });

  it('opens a cut window when a cut goal was created', async () => {
    const createdAt = NOW - 10 * DAY;
    await addCutGoal(createdAt);

    const data = await TrainingBalanceService.fetchData(NOW);

    expect(data.cutWindows).toEqual([{ from: createdAt, until: NOW + 1 }]);
  });

  it('gives no cut window for a deleted goal', async () => {
    await addCutGoal(NOW - 10 * DAY, NOW - DAY);

    const data = await TrainingBalanceService.fetchData(NOW);

    expect(data.cutWindows).toEqual([]);
  });
});

describe('TrainingBalanceService.load', () => {
  it('scores the stored data and reports when the last session started', async () => {
    const bench = await addExercise('Bench Press');
    await addLog({ startedAt: NOW - 5 * DAY, type: 'cardio', activity: 'walk', distanceM: 2000 });
    await addStrengthSession(NOW - 2 * DAY, bench);

    const reading = await TrainingBalanceService.load(NOW);

    expect(reading.summary.status).toBe('building');
    expect(reading.lastSessionAt).toBe(NOW - 2 * DAY);
  });

  it('reports no session and nothing to show for an empty history', async () => {
    const reading = await TrainingBalanceService.load(NOW);

    expect(reading.summary).toEqual({ status: 'hidden' });
    expect(reading.lastSessionAt).toBeNull();
  });

  it('leaves out the muscle groups the person excluded', async () => {
    await addStrengthSession(NOW - 2 * DAY, await addExercise('Bench Press'));
    await SettingsService.set(SETTINGS.trainingBalanceExcludedGroups, ['calves']);

    const reading = await TrainingBalanceService.load(NOW);

    expect(reading.excludedGroups).toEqual(['calves']);
    expect(reading.summary).toMatchObject({
      groups: expect.not.arrayContaining([expect.objectContaining({ group: 'calves' })]),
    });
  });
});
