import { fetchByIds } from '@/database/queryByIds';
import {
  WorkoutTodayRepository,
  type TodayWorkout,
} from '@/database/repositories/WorkoutTodayRepository';
import { readTrainingWeek } from '@/services/coachSnapshot';
import { retrievePlan } from '@/services/coachContext/plan';
import type { RetrieveRequest } from '@/utils/coachContext/types';

const mockFetchRows = jest.fn();

jest.mock('@nozbe/watermelondb', () => ({
  Q: {
    where: (...args: unknown[]) => ({ where: args }),
    eq: (value: unknown) => ({ eq: value }),
    asc: 'asc',
    sortBy: (...args: unknown[]) => ({ sortBy: args }),
  },
}));

jest.mock('@/database/database-instance', () => ({
  database: {
    get: () => ({ query: () => ({ fetch: (...args: unknown[]) => mockFetchRows(...args) }) }),
  },
}));

jest.mock('@/database/queryByIds', () => ({ fetchByIds: jest.fn() }));

jest.mock('@/database/repositories/WorkoutTodayRepository', () => ({
  WorkoutTodayRepository: { upcoming: jest.fn() },
}));

jest.mock('@/services/coachSnapshot', () => ({
  attempt: async (_label: string, read: () => Promise<unknown>, fallback: unknown) => {
    try {
      return await read();
    } catch {
      return fallback;
    }
  },
  readTrainingWeek: jest.fn(),
}));

const upcoming = WorkoutTodayRepository.upcoming as jest.Mock;
const fetchByIdsMock = fetchByIds as jest.Mock;
const readTrainingWeekMock = readTrainingWeek as jest.Mock;

const NOW = new Date(2026, 11, 3, 9, 0, 0);
const TOMORROW = new Date(2026, 11, 4, 9, 0, 0);

function request(overrides: Partial<RetrieveRequest> = {}): RetrieveRequest {
  return {
    message: 'what is my workout tomorrow',
    language: 'en-US',
    now: NOW,
    units: 'metric',
    date: { kind: 'day', day: TOMORROW },
    exercise: null,
    embedding: null,
    leavesDevice: false,
    ...overrides,
  };
}

function scheduled(overrides: Partial<TodayWorkout> = {}): TodayWorkout {
  return {
    template: { id: 'tpl-push', name: 'Push A' } as TodayWorkout['template'],
    scheduled: true,
    completedToday: false,
    ...overrides,
  };
}

function setRow(id: string, templateExerciseId: string, overrides: Record<string, unknown>) {
  return {
    id,
    templateExerciseId,
    targetReps: 8,
    targetWeight: 60,
    setOrder: 1,
    setType: 'normal',
    ...overrides,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  readTrainingWeekMock.mockResolvedValue(null);
  mockFetchRows.mockResolvedValue([
    { id: 'te-1', exerciseId: 'ex-bench', exerciseOrder: 1 },
    { id: 'te-2', exerciseId: 'ex-missing', exerciseOrder: 2 },
  ]);
  fetchByIdsMock.mockImplementation(async (table: string) => {
    if (table === 'workout_template_sets') {
      return [
        setRow('s1', 'te-1', { setOrder: 1, setType: 'warmup', targetReps: 12, targetWeight: 20 }),
        setRow('s2', 'te-1', { setOrder: 2, targetReps: 8, targetWeight: 60 }),
        setRow('s3', 'te-1', { setOrder: 3, targetReps: 10, targetWeight: 60 }),
      ];
    }

    return [{ id: 'ex-bench', name: 'Bench Press' }];
  });
});

describe('retrievePlan', () => {
  it('reads from now for a range that includes today', async () => {
    upcoming.mockResolvedValue([scheduled()]);

    const result = await retrievePlan(
      request({
        date: { kind: 'range', from: new Date(2026, 10, 30), to: new Date(2026, 11, 6) },
      })
    );

    expect(upcoming).toHaveBeenCalledWith(NOW);
    expect(result?.label).toBe('plan');
  });

  it('reads from the first day of a range that starts later', async () => {
    upcoming.mockResolvedValue([scheduled()]);
    const nextMonday = new Date(2026, 11, 7);

    await retrievePlan(
      request({ date: { kind: 'range', from: nextMonday, to: new Date(2026, 11, 13) } })
    );

    expect(upcoming).toHaveBeenCalledWith(nextMonday);
  });

  it('returns null for a range that has already ended', async () => {
    const result = await retrievePlan(
      request({
        date: { kind: 'range', from: new Date(2026, 10, 23), to: new Date(2026, 10, 29) },
      })
    );

    expect(result).toBeNull();
    expect(upcoming).not.toHaveBeenCalled();
  });

  it('keeps a range that ends today', async () => {
    upcoming.mockResolvedValue([scheduled()]);

    await retrievePlan(
      request({ date: { kind: 'range', from: new Date(2026, 10, 27), to: new Date(2026, 11, 3) } })
    );

    expect(upcoming).toHaveBeenCalledWith(NOW);
  });

  it("reads the requested day's workout", async () => {
    upcoming.mockResolvedValue([scheduled()]);

    const result = await retrievePlan(request());

    expect(upcoming).toHaveBeenCalledWith(TOMORROW);
    expect(result?.label).toBe('plan');
    expect(result?.short).toContain('Scheduled workout on 2026-12-04 Fri: "Push A", not done yet.');
  });

  it('defaults to now when there is no date', async () => {
    upcoming.mockResolvedValue([scheduled({ completedToday: true })]);

    const result = await retrievePlan(request({ date: null }));

    expect(upcoming).toHaveBeenCalledWith(NOW);
    expect(result?.short).toContain('already done');
  });

  it('prefers a scheduled workout that is not done over one that is', async () => {
    upcoming.mockResolvedValue([
      scheduled({
        template: { id: 'a', name: 'Done one' } as TodayWorkout['template'],
        completedToday: true,
      }),
      scheduled({ template: { id: 'b', name: 'Open one' } as TodayWorkout['template'] }),
    ]);

    const result = await retrievePlan(request());

    expect(result?.short).toContain('"Open one"');
  });

  it('labels a rotation pick as the next workout in their plan', async () => {
    upcoming.mockResolvedValue([
      {
        template: { id: 'tpl-legs', name: 'Legs' } as TodayWorkout['template'],
        planId: 'plan-1',
        planName: 'Rotation',
        scheduled: false,
        completedToday: false,
      },
    ]);

    const result = await retrievePlan(request());

    expect(result?.short).toContain('Next workout in their plan: "Legs"');
    expect(result?.long).toContain('- Plan: "Rotation".');
  });

  it('labels a history suggestion as a rotation suggestion', async () => {
    upcoming.mockResolvedValue([
      {
        template: { id: 'tpl-x', name: 'Upper' } as TodayWorkout['template'],
        scheduled: false,
        completedToday: false,
        lastCompletedAt: 1,
      },
    ]);

    const result = await retrievePlan(request());

    expect(result?.short).toContain('Suggested by rotation, not in their plan: "Upper"');
  });

  it('lists planned working sets with reps and a shared load, skipping warm-ups', async () => {
    upcoming.mockResolvedValue([scheduled()]);

    const result = await retrievePlan(request());

    expect(fetchByIdsMock).toHaveBeenCalledWith(
      'workout_template_sets',
      'template_exercise_id',
      ['te-1', 'te-2'],
      expect.anything()
    );
    expect(result?.long).toContain('- Planned exercise: Bench Press, 2 sets of 8-10 at 60 kg.');
    expect(result?.short).not.toContain('Planned exercise');
  });

  it('keeps the workout but drops an exercise whose name cannot be read', async () => {
    upcoming.mockResolvedValue([scheduled()]);

    const result = await retrievePlan(request());

    expect(result?.long).not.toContain('ex-missing');
    expect(result?.long).toContain('Bench Press');
  });

  it('adds an active training week only to the long form', async () => {
    upcoming.mockResolvedValue([scheduled()]);
    readTrainingWeekMock.mockResolvedValue({ decision: 'repeat', untilDay: '2026-12-07' });

    const result = await retrievePlan(request());

    expect(result?.long).toContain('repeat last week');
    expect(result?.short).not.toContain('Training week');
  });

  it('returns null when there is no workout at all', async () => {
    upcoming.mockResolvedValue([]);

    expect(await retrievePlan(request())).toBeNull();
  });

  it('returns null when the workout read fails', async () => {
    upcoming.mockRejectedValue(new Error('db down'));

    expect(await retrievePlan(request())).toBeNull();
  });
});
