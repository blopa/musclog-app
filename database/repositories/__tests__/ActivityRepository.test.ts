import { database } from '@/database/database-instance';
import { ActivityRepository } from '@/database/repositories/ActivityRepository';
import { FastedDayRepository } from '@/database/repositories/FastedDayRepository';
import { setDayStartMinutes } from '@/utils/foodClock';

jest.mock('@nozbe/watermelondb', () => ({
  Q: {
    where: jest.fn((field: string, condition: unknown) => ({ field, condition })),
    eq: jest.fn((value: unknown) => value),
    notEq: jest.fn((value: unknown) => ({ notEq: value })),
    gte: jest.fn((value: unknown) => ({ gte: value })),
    lt: jest.fn((value: unknown) => ({ lt: value })),
    between: jest.fn((from: number, to: number) => ({ from, to })),
    sortBy: jest.fn((field: string, direction: string) => ({ kind: 'sortBy', field, direction })),
    take: jest.fn((count: number) => ({ kind: 'take', count })),
    desc: 'desc',
  },
}));

jest.mock('@/database/database-instance', () => ({ database: { get: jest.fn() } }));
jest.mock('@/database/repositories/FastedDayRepository', () => ({
  FastedDayRepository: { getAllFastedDayKeys: jest.fn() },
}));

function mockTables(rows: Record<string, unknown[]>, workoutCount?: number) {
  const queries: Record<string, unknown[]> = {};
  (database.get as jest.Mock).mockImplementation((table: string) => ({
    query: (...clauses: unknown[]) => {
      queries[table] = clauses;
      return {
        fetch: async () => rows[table] ?? [],
        fetchCount: async () => workoutCount ?? (rows[table] ?? []).length,
      };
    },
  }));

  return queries;
}

describe('ActivityRepository.lastActivity', () => {
  beforeEach(() => {
    (FastedDayRepository.getAllFastedDayKeys as jest.Mock).mockResolvedValue(new Set<number>());
  });

  it('reports null for an area the person never used', async () => {
    mockTables({});

    expect(await ActivityRepository.lastActivity()).toEqual({
      lastWorkoutAt: null,
      lastFoodAt: null,
      lastWeighInAt: null,
    });
  });

  it('reads the newest completed workout, food log and weigh-in with one row each', async () => {
    const queries = mockTables({
      workout_logs: [{ completedAt: 1_000 }],
      nutrition_logs: [{ date: 2_000 }],
      user_metrics: [{ date: 3_000 }],
    });

    expect(await ActivityRepository.lastActivity()).toEqual({
      lastWorkoutAt: 1_000,
      lastFoodAt: new Date(2_000).setHours(0, 0, 0, 0),
      lastWeighInAt: 3_000,
    });
    for (const clauses of Object.values(queries)) {
      expect(clauses).toContainEqual({ kind: 'take', count: 1 });
    }
    expect(queries.workout_logs).toContainEqual({
      field: 'completed_at',
      condition: { notEq: null },
    });
  });

  it('reports a 01:00 log as the previous food day when the day starts at 04:00', async () => {
    setDayStartMinutes(4 * 60);
    try {
      mockTables({
        nutrition_logs: [{ date: new Date(2026, 11, 23, 1, 0).getTime(), timezone: null }],
      });

      expect((await ActivityRepository.lastActivity()).lastFoodAt).toBe(
        new Date(2026, 11, 22).getTime()
      );
    } finally {
      setDayStartMinutes(0);
    }
  });

  it('counts a flagged fasting day as food activity when it is newer than the last log', async () => {
    const fastDay = new Date(2026, 8, 10).getTime();
    (FastedDayRepository.getAllFastedDayKeys as jest.Mock).mockResolvedValue(
      new Set([Date.UTC(2026, 8, 3), Date.UTC(2026, 8, 10)])
    );
    mockTables({ nutrition_logs: [{ date: new Date(2026, 8, 5).getTime() }] });

    const result = await ActivityRepository.lastActivity();

    expect(new Date(result.lastFoodAt!).getDate()).toBe(new Date(fastDay).getDate());
    expect(result.lastFoodAt!).toBeGreaterThan(new Date(2026, 8, 5).getTime());
  });

  it('keeps the food log when it is newer than every fasting day', async () => {
    (FastedDayRepository.getAllFastedDayKeys as jest.Mock).mockResolvedValue(
      new Set([Date.UTC(2026, 8, 3)])
    );
    const logAt = new Date(2026, 8, 20, 12).getTime();
    mockTables({ nutrition_logs: [{ date: logAt }] });

    expect((await ActivityRepository.lastActivity()).lastFoodAt).toBe(
      new Date(2026, 8, 20).getTime()
    );
  });
});

describe('ActivityRepository.between', () => {
  const from = new Date(2026, 8, 1).getTime();
  const to = new Date(2026, 8, 10, 9).getTime();

  it('returns the completed workouts of the half-open [from, to) range', async () => {
    const queries = mockTables({ workout_logs: [{ completedAt: from + 1_000 }] });

    const { workouts } = await ActivityRepository.between(from, to);

    expect(workouts).toEqual([{ completedAt: from + 1_000 }]);
    expect(queries.workout_logs).toContainEqual({
      field: 'completed_at',
      condition: { gte: from },
    });
    expect(queries.workout_logs).toContainEqual({
      field: 'completed_at',
      condition: { lt: to },
    });
  });

  it('keeps food of the last day logged for later than now, and drops the days outside', async () => {
    const dinner = new Date(2026, 8, 10, 20).getTime();
    mockTables({
      nutrition_logs: [
        { date: new Date(2026, 7, 31, 12).getTime() },
        { date: dinner },
        { date: new Date(2026, 8, 11, 12).getTime() },
      ],
    });

    expect((await ActivityRepository.between(from, to)).foodAt).toEqual([
      new Date(2026, 8, 10).getTime(),
    ]);
  });

  it('excludes the end day when to is an exact local midnight boundary', async () => {
    const midnightEnd = new Date(2026, 8, 11).getTime();
    const inside = new Date(2026, 8, 10, 12).getTime();
    mockTables({
      nutrition_logs: [{ date: inside }, { date: new Date(2026, 8, 11, 8).getTime() }],
    });

    expect((await ActivityRepository.between(from, midnightEnd)).foodAt).toEqual([
      new Date(2026, 8, 10).getTime(),
    ]);
  });

  it('returns empty activity when to <= from', async () => {
    mockTables({ workout_logs: [{ completedAt: from }], nutrition_logs: [{ date: from }] });

    expect(await ActivityRepository.between(from, from)).toEqual({ workouts: [], foodAt: [] });
  });

  it('puts food on the day it was recorded, in the timezone it was recorded in', async () => {
    mockTables({
      nutrition_logs: [{ date: Date.UTC(2026, 8, 4, 23, 30), timezone: '+05:00' }],
    });

    const [at] = (await ActivityRepository.between(from, to)).foodAt;

    expect(at).toBe(new Date(2026, 8, 5).getTime());
  });

  it('keeps the recorded food day across a device daylight-saving offset change', async () => {
    mockTables({
      nutrition_logs: [{ date: Date.UTC(2026, 2, 29, 10, 30), timezone: '-10:00' }],
    });
    // The device sees the original instant after the Amsterdam DST switch.
    const offset = jest.spyOn(Date.prototype, 'getTimezoneOffset').mockReturnValueOnce(-120);
    try {
      const { foodAt } = await ActivityRepository.between(
        new Date(2026, 2, 29).getTime(),
        new Date(2026, 2, 30).getTime()
      );
      expect(foodAt).toEqual([new Date(2026, 2, 29).getTime()]);
    } finally {
      offset.mockRestore();
    }
  });
});

describe('ActivityRepository.countWorkoutsBetween', () => {
  const from = new Date(2026, 8, 1).getTime();
  const to = new Date(2026, 8, 10).getTime();

  it('counts completed workouts in [from, to) via fetchCount without hydrating rows', async () => {
    const queries = mockTables({}, 4);

    expect(await ActivityRepository.countWorkoutsBetween(from, to)).toBe(4);
    expect(queries.workout_logs).toContainEqual({
      field: 'completed_at',
      condition: { gte: from },
    });
    expect(queries.workout_logs).toContainEqual({
      field: 'completed_at',
      condition: { lt: to },
    });
  });

  it('returns 0 without querying when to <= from', async () => {
    (database.get as jest.Mock).mockClear();

    expect(await ActivityRepository.countWorkoutsBetween(from, from)).toBe(0);
    expect(database.get).not.toHaveBeenCalled();
  });
});
