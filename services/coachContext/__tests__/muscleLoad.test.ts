import { MuscleLoadRepository } from '@/database/repositories/MuscleLoadRepository';
import { retrieveMuscleLoad } from '@/services/coachContext/muscleLoad';
import type { RetrieveRequest } from '@/utils/coachContext/types';

jest.mock('@/database/repositories/MuscleLoadRepository', () => ({
  MuscleLoadRepository: { fetchRecentSets: jest.fn() },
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

const mockedSets = MuscleLoadRepository.fetchRecentSets as jest.Mock;

const now = Date.UTC(2026, 11, 4, 12);

const request: RetrieveRequest = {
  message: 'how is my training load',
  language: 'en',
  now: new Date(now),
  units: 'metric',
  date: null,
  exercise: null,
  embedding: null,
  leavesDevice: false,
};

function set(sessionId: string, performedAt: number, muscle: string) {
  return {
    performedAt,
    sessionId,
    muscles: [{ name: muscle, role: 'primary' as const }],
    isWorkingSet: true,
    mechanicType: 'compound',
    exerciseId: 'x',
    exerciseName: 'x',
    reps: 5,
    weightKg: 80,
    workoutName: 'w',
  };
}

describe('retrieveMuscleLoad', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('lists the muscles with recent load, by load, with counted sets', async () => {
    const recent = now - 3600000;
    mockedSets.mockResolvedValue([
      set('s1', recent, 'quadriceps'),
      set('s1', recent, 'quadriceps'),
      set('s1', recent, 'quadriceps'),
      set('s2', recent - 86400000, 'biceps'),
    ]);

    const block = await retrieveMuscleLoad(request);

    expect(mockedSets).toHaveBeenCalledWith(now);
    expect(block?.label).toBe('muscle_load');
    expect(block?.long).toContain('- quadriceps: light load; counted sets this week: 3, below 10.');
    expect(block?.long.indexOf('quadriceps')).toBeLessThan(block?.long.indexOf('biceps') ?? 0);
  });

  it('returns null when no muscle has load', async () => {
    mockedSets.mockResolvedValue([]);

    await expect(retrieveMuscleLoad(request)).resolves.toBeNull();
  });

  it('returns null instead of throwing when the read fails', async () => {
    mockedSets.mockRejectedValue(new Error('database closed'));

    await expect(retrieveMuscleLoad(request)).resolves.toBeNull();
  });
});
