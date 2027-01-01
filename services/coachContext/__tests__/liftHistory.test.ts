jest.mock('@/utils/handleError', () => ({ handleError: jest.fn(async () => undefined) }));
import { fetchCompletedSetHistory } from '@/database/workoutSetHistory';
import { ExerciseUserSettingsService } from '@/database/services/ExerciseUserSettingsService';
import { GymService } from '@/database/services/GymService';
import { SettingsService } from '@/database/services/SettingsService';
import { retrieveLiftHistory } from '@/services/coachContext/liftHistory';
import type { RetrieveRequest } from '@/utils/coachContext/types';
import { settingsGetMock } from '@/database/services/__tests__/settingsGetMock';

jest.mock('@/database/workoutSetHistory', () => ({ fetchCompletedSetHistory: jest.fn() }));

jest.mock('@/database/services/ExerciseUserSettingsService', () => ({
  ExerciseUserSettingsService: { getWeightUnitsResolver: jest.fn() },
}));

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { get: jest.fn() },
}));

jest.mock('@/database/services/GymService', () => ({
  GymService: { getActiveGym: jest.fn() },
}));

const mockedHistory = fetchCompletedSetHistory as jest.Mock;
const mockedResolver = ExerciseUserSettingsService.getWeightUnitsResolver as jest.Mock;
const mockedGym = GymService.getActiveGym as jest.Mock;
const mockedWorkoutDays = SettingsService.get as jest.Mock;

function request(overrides: Partial<RetrieveRequest> = {}): RetrieveRequest {
  return {
    message: 'how is my bench',
    language: 'en',
    now: new Date(2026, 11, 4),
    units: 'metric',
    date: null,
    exercise: { exerciseId: 'fx-bench', name: 'Bench Press', score: 0.95 },
    embedding: null,
    leavesDevice: false,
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
    expect(block?.long).toContain('- Completed sessions of this exercise: 2.');
    expect(block?.long.indexOf('80 kg x 5 @RIR 2')).toBeLessThan(
      block?.long.indexOf('60 kg x 8') ?? 0
    );
    expect(block?.long).not.toContain('20 kg x 10');
    expect(block?.long).not.toContain('90 kg');
    expect(block?.sources).toEqual({
      short: { kind: 'liftSessions', exercise: 'Bench Press', count: 2 },
      long: { kind: 'liftSessions', exercise: 'Bench Press', count: 2 },
    });
  });

  it('reports fewer sessions for the short form than the long one', async () => {
    const days = [1, 2, 3, 4];
    mockedHistory.mockResolvedValue({
      logs: days.map((day) => log(`l${day}`, Date.UTC(2026, 10, day, 12))),
      logExercises: days.map((day) => logExercise(`le${day}`, `l${day}`)),
      sets: days.map((day) => set(`le${day}`, 1, 60 + day, 5)),
    });

    const block = await retrieveLiftHistory(request());

    expect(block?.sources).toEqual({
      short: { kind: 'liftSessions', exercise: 'Bench Press', count: 2 },
      long: { kind: 'liftSessions', exercise: 'Bench Press', count: 4 },
    });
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

  it('sends no lift history to a cloud AI while workout history is set to none', async () => {
    mockedWorkoutDays.mockImplementation(settingsGetMock({ workoutHistoryDays: 'none' }));

    await expect(retrieveLiftHistory(request({ leavesDevice: true }))).resolves.toBeNull();
    expect(mockedHistory).not.toHaveBeenCalled();
  });

  it('sends a cloud AI only the sessions inside the chosen days', async () => {
    mockedWorkoutDays.mockImplementation(settingsGetMock({ workoutHistoryDays: '7' }));
    mockedHistory.mockResolvedValue({
      logs: [log('old', Date.UTC(2026, 10, 1, 12)), log('new', Date.UTC(2026, 11, 3, 12))],
      logExercises: [logExercise('le-old', 'old'), logExercise('le-new', 'new')],
      sets: [set('le-old', 1, 60, 8), set('le-new', 1, 80, 5)],
    });

    const block = await retrieveLiftHistory(request({ leavesDevice: true }));

    expect(block?.long).toContain('80 kg x 5');
    expect(block?.long).not.toContain('60 kg x 8');
    expect(block?.long).toContain('- Completed sessions of this exercise: 1.');
  });

  it('ignores the workout history setting for AI on the phone', async () => {
    mockedWorkoutDays.mockImplementation(settingsGetMock({ workoutHistoryDays: 'none' }));
    mockedHistory.mockResolvedValue({
      logs: [log('old', Date.UTC(2026, 10, 1, 12))],
      logExercises: [logExercise('le-old', 'old')],
      sets: [set('le-old', 1, 60, 8)],
    });

    const block = await retrieveLiftHistory(request({ leavesDevice: false }));

    expect(block?.long).toContain('60 kg x 8');
    expect(mockedWorkoutDays).not.toHaveBeenCalled();
  });

  it('rejects when the read fails, for the assembler to report', async () => {
    mockedHistory.mockRejectedValue(new Error('database closed'));

    await expect(retrieveLiftHistory(request())).rejects.toThrow('database closed');
  });
});
