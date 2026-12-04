import { WorkoutService } from '@/database/services/WorkoutService';
import { retrieveRecentTraining } from '@/services/coachContext/recentTraining';
import type { RetrieveRequest } from '@/utils/coachContext/types';

jest.mock('@/database/services/WorkoutService', () => ({
  WorkoutService: { getWorkoutHistory: jest.fn(), getWorkoutWithDetails: jest.fn() },
}));

jest.mock('@/services/coachSnapshot', () => ({
  attempt: async (_label: string, read: () => Promise<unknown>, fallback: unknown) => {
    try {
      return await read();
    } catch {
      return fallback;
    }
  },
}));

const mockedHistory = WorkoutService.getWorkoutHistory as jest.Mock;
const mockedDetails = WorkoutService.getWorkoutWithDetails as jest.Mock;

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
    expect(block?.label).toBe('recent_training');
    expect(block?.long).toContain('Push A (volume 800 kg, 52 min)');
    expect(block?.long).toContain('Bench Press top set 80 kg x 5');
    expect(block?.short).toContain('Push A: volume 800 kg.');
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
});
