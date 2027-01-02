jest.mock('@/utils/handleError', () => ({ handleError: jest.fn(async () => undefined) }));
import { SettingsService } from '@/database/services/SettingsService';
import { WorkoutService } from '@/database/services/WorkoutService';
import { retrieveRecentTraining } from '@/services/coachContext/recentTraining';
import type { RetrieveRequest } from '@/utils/coachContext/types';
import { settingsGetMock } from '@/database/services/__tests__/settingsGetMock';

jest.mock('@/database/services/WorkoutService', () => ({
  WorkoutService: { getWorkoutHistory: jest.fn(), getWorkoutWithDetails: jest.fn() },
}));

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { get: jest.fn() },
}));

const mockedHistory = WorkoutService.getWorkoutHistory as jest.Mock;
const mockedDetails = WorkoutService.getWorkoutWithDetails as jest.Mock;
const mockedHistoryDays = SettingsService.get as jest.Mock;

const request: RetrieveRequest = {
  message: 'what did I train',
  language: 'en',
  now: new Date(2026, 11, 4),
  units: 'metric',
  date: null,
  exercise: null,
  embedding: null,
  leavesDevice: false,
};

function workout(id: string, startedAt: number, name: string) {
  return {
    id,
    startedAt,
    completedAt: startedAt + 52 * 60000,
    workoutName: name,
  };
}

describe('retrieveRecentTraining', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedHistoryDays.mockImplementation(settingsGetMock({ workoutHistoryDays: '30' }));
  });

  it('reads the recent completed workouts with the configured cap', async () => {
    mockedHistory.mockResolvedValue([]);

    await expect(retrieveRecentTraining(request)).resolves.toBeNull();
    expect(mockedHistory).toHaveBeenCalledWith(undefined, 4);
  });

  it('shapes each workout from its details and the working sets only', async () => {
    const startedAt = Date.UTC(2026, 11, 3, 6);
    mockedHistory.mockResolvedValue([workout('w1', startedAt, 'Push A')]);
    mockedDetails.mockResolvedValue({
      workoutLog: workout('w1', startedAt, 'Push A'),
      exercises: [{ id: 'fx-bench', name: 'Bench Press' }],
      logExercises: [{ id: 'le1', exerciseId: 'fx-bench' }],
      sets: [
        {
          logExerciseId: 'le1',
          weight: 80,
          reps: 5,
          setType: 'working',
          completionStatus: 'performed',
        },
        {
          logExerciseId: 'le1',
          weight: 80,
          reps: 5,
          setType: 'working',
          completionStatus: 'performed',
        },
        {
          logExerciseId: 'le1',
          weight: 30,
          reps: 10,
          setType: 'warmup',
          completionStatus: 'performed',
        },
        {
          logExerciseId: 'le1',
          weight: 100,
          reps: 5,
          setType: 'working',
          completionStatus: 'skipped',
        },
      ],
    });

    const block = await retrieveRecentTraining(request);

    expect(mockedDetails).toHaveBeenCalledWith('w1');
    expect(block?.long).toContain('Push A (volume 800 kg, 52 min)');
    expect(block?.long).toContain('Bench Press top set 80 kg x 5');
    expect(block?.short).toContain('Push A: volume 800 kg.');
  });

  it('reports the workouts kept, fewer for the short form', async () => {
    const startedAt = Date.UTC(2026, 11, 3, 6);
    mockedHistory.mockResolvedValue([
      workout('a', startedAt, 'A'),
      workout('b', startedAt - 86400000, 'B'),
      workout('c', startedAt - 2 * 86400000, 'C'),
    ]);
    mockedDetails.mockImplementation(async (id: string) => ({
      workoutLog: workout(id, startedAt, id),
      exercises: [],
      logExercises: [],
      sets: [],
    }));

    const block = await retrieveRecentTraining(request);

    expect(block?.sources).toEqual({
      short: { kind: 'recentWorkouts', count: 2 },
      long: { kind: 'recentWorkouts', count: 3 },
    });
  });

  it('drops one workout whose read fails and keeps the others', async () => {
    const startedAt = Date.UTC(2026, 11, 3, 6);
    mockedHistory.mockResolvedValue([
      workout('bad', startedAt, 'Legs'),
      workout('good', startedAt - 86400000, 'Pull'),
    ]);
    mockedDetails.mockImplementation(async (id: string) => {
      if (id === 'bad') {
        throw new Error('missing');
      }

      return {
        workoutLog: workout('good', startedAt - 86400000, 'Pull'),
        exercises: [],
        logExercises: [],
        sets: [],
      };
    });

    const block = await retrieveRecentTraining(request);

    expect(block?.long).toContain('Pull');
    expect(block?.long).not.toContain('Legs');
  });

  it('leaves out a workout older than the history setting when it leaves the device', async () => {
    const recent = Date.UTC(2026, 11, 3, 6);
    const old = Date.UTC(2026, 9, 1, 6);
    mockedHistoryDays.mockImplementation(settingsGetMock({ workoutHistoryDays: '7' }));
    mockedHistory.mockResolvedValue([
      workout('recent', recent, 'Push A'),
      workout('old', old, 'Legs'),
    ]);
    mockedDetails.mockImplementation(async (id: string) => ({
      workoutLog: workout(id, id === 'recent' ? recent : old, id === 'recent' ? 'Push A' : 'Legs'),
      exercises: [],
      logExercises: [],
      sets: [],
    }));

    const block = await retrieveRecentTraining({ ...request, leavesDevice: true });

    expect(mockedDetails).toHaveBeenCalledTimes(1);
    expect(mockedDetails).toHaveBeenCalledWith('recent');
    expect(block?.long).toContain('Push A');
    expect(block?.long).not.toContain('Legs');
  });

  it('returns null when the history setting is none and the data leaves the device', async () => {
    mockedHistoryDays.mockImplementation(settingsGetMock({ workoutHistoryDays: 'none' }));

    await expect(retrieveRecentTraining({ ...request, leavesDevice: true })).resolves.toBeNull();
    expect(mockedHistory).not.toHaveBeenCalled();
    expect(mockedDetails).not.toHaveBeenCalled();
  });

  it('shows every workout when the data stays on the device, whatever the setting', async () => {
    const recent = Date.UTC(2026, 11, 3, 6);
    const old = Date.UTC(2026, 9, 1, 6);
    mockedHistoryDays.mockImplementation(settingsGetMock({ workoutHistoryDays: 'none' }));
    mockedHistory.mockResolvedValue([
      workout('recent', recent, 'Push A'),
      workout('old', old, 'Legs'),
    ]);
    mockedDetails.mockImplementation(async (id: string) => ({
      workoutLog: workout(id, id === 'recent' ? recent : old, id === 'recent' ? 'Push A' : 'Legs'),
      exercises: [],
      logExercises: [],
      sets: [],
    }));

    const block = await retrieveRecentTraining({ ...request, leavesDevice: false });

    expect(mockedDetails).toHaveBeenCalledTimes(2);
    expect(block?.long).toContain('Push A');
    expect(block?.long).toContain('Legs');
  });
});
