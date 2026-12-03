import { fetchCompletedSetHistory } from '@/database/workoutSetHistory';
import { ExerciseUserSettingsService } from '@/database/services/ExerciseUserSettingsService';
import { GymService } from '@/database/services/GymService';
import { retrieveLiftHistory } from '@/services/coachContext/liftHistory';
import type { RetrieveRequest } from '@/utils/coachContext/types';

jest.mock('@/database/workoutSetHistory', () => ({ fetchCompletedSetHistory: jest.fn() }));

jest.mock('@/database/services/ExerciseUserSettingsService', () => ({
  ExerciseUserSettingsService: { getWeightUnitsResolver: jest.fn() },
}));

jest.mock('@/database/services/GymService', () => ({
  GymService: { getActiveGym: jest.fn() },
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

const mockedHistory = fetchCompletedSetHistory as jest.Mock;
const mockedResolver = ExerciseUserSettingsService.getWeightUnitsResolver as jest.Mock;
const mockedGym = GymService.getActiveGym as jest.Mock;

function request(overrides: Partial<RetrieveRequest> = {}): RetrieveRequest {
  return {
    message: 'how is my bench',
    language: 'en',
    now: new Date(2026, 11, 4),
    units: 'metric',
    date: null,
    exercise: { exerciseId: 'fx-bench', name: 'Bench Press', score: 0.95 },
    embedding: null,
    ...overrides,
  };
}

function log(id: string, startedAt: number) {
  return { id, startedAt, completedAt: startedAt + 3600000, workoutName: 'Push' };
}

function logExercise(id: string, workoutLogId: string) {
  return { id, workoutLogId, exerciseId: 'fx-bench' };
}

function set(logExerciseId: string, setOrder: number, weight: number, reps: number, extra = {}) {
  return {
    logExerciseId,
    setOrder,
    weight,
    reps,
    repsInReserve: 0,
    rirRecorded: false,
    completionStatus: 'performed',
    setType: 'working',
    ...extra,
  };
}

describe('retrieveLiftHistory', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedGym.mockResolvedValue(null);
    mockedResolver.mockResolvedValue(() => 'metric');
  });

  it('returns null without an exercise and reads nothing', async () => {
    await expect(retrieveLiftHistory(request({ exercise: null }))).resolves.toBeNull();
    expect(mockedHistory).not.toHaveBeenCalled();
  });

  it('builds the lift block from working sets, newest session first, without warm-ups', async () => {
    mockedHistory.mockResolvedValue({
      logs: [log('old', Date.UTC(2026, 10, 1, 12)), log('new', Date.UTC(2026, 11, 3, 12))],
      logExercises: [logExercise('le-old', 'old'), logExercise('le-new', 'new')],
      sets: [
        set('le-old', 1, 60, 8, { rirRecorded: true, repsInReserve: 2 }),
        set('le-new', 1, 20, 10, { setType: 'warmup' }),
        set('le-new', 2, 80, 5, { rirRecorded: true, repsInReserve: 2 }),
        set('le-new', 3, 90, 3, { completionStatus: 'skipped' }),
      ],
    });

    const block = await retrieveLiftHistory(request());

    expect(mockedHistory).toHaveBeenCalledWith({ exerciseIds: new Set(['fx-bench']) });
    expect(block?.label).toBe('lift_history');
    expect(block?.long).toContain('- Completed sessions of this exercise: 2.');
    expect(block?.long.indexOf('80 kg x 5 @RIR 2')).toBeLessThan(
      block?.long.indexOf('60 kg x 8') ?? 0
    );
    expect(block?.long).not.toContain('20 kg x 10');
    expect(block?.long).not.toContain('90 kg');
  });

  it('shows the exercise in pounds when its unit resolves to imperial', async () => {
    mockedResolver.mockResolvedValue(() => 'imperial');
    mockedHistory.mockResolvedValue({
      logs: [log('a', Date.UTC(2026, 11, 3, 12))],
      logExercises: [logExercise('le', 'a')],
      sets: [set('le', 1, 100, 5)],
    });

    const block = await retrieveLiftHistory(request({ units: 'metric' }));

    expect(block?.long).toMatch(/220\.5 lbs x 5/);
  });

  it('returns null when the exercise has no completed working sets', async () => {
    mockedHistory.mockResolvedValue({ logs: [], logExercises: [], sets: [] });

    await expect(retrieveLiftHistory(request())).resolves.toBeNull();
  });

  it('returns null instead of throwing when the read fails', async () => {
    mockedHistory.mockRejectedValue(new Error('database closed'));

    await expect(retrieveLiftHistory(request())).resolves.toBeNull();
  });
});
