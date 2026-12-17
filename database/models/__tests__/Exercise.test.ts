import { Q } from '@nozbe/watermelondb';

import Exercise from '@/database/models/Exercise';

jest.mock('@nozbe/watermelondb', () => {
  const actual = jest.requireActual('@nozbe/watermelondb');
  return {
    ...actual,
    Q: {
      where: jest.fn((field: string, condition: unknown) => ({ field, condition })),
      eq: jest.fn((value: unknown) => ({ op: 'eq', value })),
      oneOf: jest.fn((values: unknown[]) => ({ op: 'oneOf', values })),
    },
  };
});

describe('Exercise.markAsDeleted', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  function makeExercise(
    activeLogIds: string[],
    workoutLogs: { id: string; completedAt: number | null | undefined; deletedAt?: number | null }[]
  ) {
    const queryFn = jest.fn((...clauses: any[]) => {
      const oneOfClause = clauses.find((c) => c.field === 'id');
      const ids: string[] = oneOfClause?.condition?.values ?? [];
      const hasDeletedNull = clauses.some(
        (c) => c.field === 'deleted_at' && c.condition?.op === 'eq' && c.condition?.value === null
      );
      return {
        fetch: jest.fn(async () =>
          workoutLogs.filter((w) => ids.includes(w.id) && (!hasDeletedNull || w.deletedAt == null))
        ),
      };
    });

    const instance = Object.create(Exercise.prototype) as any;
    Object.defineProperty(instance, 'source', { value: 'user', configurable: true });
    Object.defineProperty(instance, 'collection', {
      value: {
        database: {
          write: jest.fn((work: () => unknown) => Promise.resolve(work())),
        },
      },
      configurable: true,
    });
    Object.defineProperty(instance, 'logExercises', {
      value: {
        fetch: jest
          .fn()
          .mockResolvedValue(
            activeLogIds.map((workoutLogId) => ({ workoutLogId, deletedAt: null }))
          ),
      },
      configurable: true,
    });
    Object.defineProperty(instance, 'collections', {
      value: {
        get: jest.fn().mockReturnValue({ query: queryFn }),
      },
      configurable: true,
    });
    Object.defineProperty(instance, 'update', {
      value: jest.fn(async (cb: (rec: any) => void) => {
        const draft: any = {};
        cb(draft);
        return draft;
      }),
      configurable: true,
    });

    return { instance, queryFn };
  }

  it('chunks workoutLogIds into <=300 per query and filters out soft-deleted workout logs', async () => {
    const ids = Array.from({ length: 650 }, (_, i) => `w-${i}`);
    const workoutLogs = ids.map((id) => ({
      id,
      completedAt: null,
      deletedAt: null,
    }));
    const { instance, queryFn } = makeExercise(ids, workoutLogs);

    await instance.markAsDeleted();

    expect(queryFn).toHaveBeenCalledTimes(3);
    const oneOfCalls = (Q.oneOf as jest.Mock).mock.calls;
    expect(oneOfCalls.map((c) => c[0].length)).toEqual([300, 300, 50]);
    expect(instance.update).toHaveBeenCalledTimes(1);
  });

  it('allows deletion when only soft-deleted completed workouts reference the exercise', async () => {
    const { instance } = makeExercise(
      ['w-deleted'],
      [{ id: 'w-deleted', completedAt: 1000, deletedAt: 2000 }]
    );

    await instance.markAsDeleted();

    expect(instance.update).toHaveBeenCalledTimes(1);
  });

  it('rejects deletion when a live completed workout references the exercise', async () => {
    const { instance } = makeExercise(
      ['w-live'],
      [{ id: 'w-live', completedAt: 1000, deletedAt: null }]
    );

    await expect(instance.markAsDeleted()).rejects.toThrow(
      'Cannot delete exercise that is referenced in completed workout logs'
    );
    expect(instance.update).not.toHaveBeenCalled();
  });
});
