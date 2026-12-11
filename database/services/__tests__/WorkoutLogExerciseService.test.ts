import { database } from '@/database/database-instance';
import { WorkoutLogExerciseService } from '@/database/services/WorkoutLogExerciseService';
import { serializeSetPrescription } from '@/utils/setPrescription';

jest.mock('@nozbe/watermelondb', () => ({
  Q: {
    where: jest.fn((field: string, condition: any) => ({ field, condition })),
    eq: jest.fn((value: any) => value),
    notEq: jest.fn((value: any) => value),
    gte: jest.fn((value: any) => value),
    lte: jest.fn((value: any) => value),
    oneOf: jest.fn((values: any[]) => values),
    sortBy: jest.fn((field: string, direction: any) => ({ field, direction })),
    take: jest.fn((count: number) => count),
    skip: jest.fn((count: number) => count),
    desc: 'desc' as const,
    asc: 'asc' as const,
  },
}));

jest.mock('../../index', () => require('../../database-instance'));

jest.mock('../../database-instance', () => {
  const mockQuery = {
    fetch: jest.fn().mockResolvedValue([]),
    extend: jest.fn().mockReturnThis(),
  };

  const mockCollection = {
    query: jest.fn().mockReturnValue(mockQuery),
    find: jest.fn().mockResolvedValue(null),
    create: jest.fn().mockResolvedValue({}),
    prepareCreate: jest.fn().mockReturnValue({}),
    fetch: jest.fn().mockResolvedValue([]),
  };

  const mockCallWriter = jest.fn((work: () => unknown) => Promise.resolve(work()));
  const mockWriter = { callWriter: mockCallWriter } as any;

  return {
    database: {
      get: jest.fn().mockReturnValue(mockCollection),
      write: jest.fn((callback) => Promise.resolve(callback(mockWriter))),
      batch: jest.fn().mockResolvedValue(undefined),
      collections: {
        get: jest.fn().mockReturnValue(mockCollection),
      },
    },
    __callWriter: mockCallWriter,
  };
});

const mockDatabase = database as jest.Mocked<typeof database>;

const collection = (overrides: { fetch?: jest.Mock; find?: jest.Mock } = {}) => ({
  create: jest.fn().mockResolvedValue({}),
  find: overrides.find ?? jest.fn().mockResolvedValue(null),
  prepareCreate: jest.fn().mockReturnValue({}),
  query: jest.fn().mockReturnValue({
    extend: jest.fn().mockReturnThis(),
    fetch: overrides.fetch ?? jest.fn().mockResolvedValue([]),
  }),
});

function installTables(tables: Record<string, any[] | { find?: jest.Mock }>) {
  mockDatabase.get.mockImplementation((table: string) => {
    const entry = tables[table];
    if (!entry) {
      return collection() as any;
    }
    if (Array.isArray(entry)) {
      return collection({ fetch: jest.fn().mockResolvedValue(entry) }) as any;
    }
    return collection(entry) as any;
  });
}

describe('WorkoutLogExerciseService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDatabase.get.mockReset();
    mockDatabase.get.mockReturnValue(collection() as any);
  });

  describe('replaceLogExercise', () => {
    const record = (fields: Record<string, unknown>) => {
      const row: any = { ...fields };
      row.prepareUpdate = jest.fn((updater: (draft: any) => void) => {
        updater(row);
        return row;
      });
      return row;
    };

    it('swaps the block and records what it replaced and why, in one batch', async () => {
      const block = record({ id: 'le-1', exerciseId: 'bench', updatedAt: 1 });
      installTables({ workout_log_exercises: { find: jest.fn().mockResolvedValue(block) } });

      await WorkoutLogExerciseService.replaceLogExercise('le-1', 'db-bench', { reason: 'pain' });

      expect(block).toMatchObject({
        exerciseId: 'db-bench',
        replacedExerciseId: 'bench',
        substitutionReason: 'pain',
      });
      expect(block.updatedAt).toBeGreaterThan(1);
      expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
    });

    it('never touches the template the session came from', async () => {
      const block = record({ id: 'le-1', exerciseId: 'bench', templateExerciseId: 'tpl-ex-1' });
      installTables({ workout_log_exercises: { find: jest.fn().mockResolvedValue(block) } });

      await WorkoutLogExerciseService.replaceLogExercise('le-1', 'db-bench', {
        reason: 'just_today',
      });

      const touched = mockDatabase.get.mock.calls.map(([table]) => table);
      expect(touched).not.toContain('workout_template_exercises');
      expect(touched).not.toContain('workout_template_sets');
      expect(block.templateExerciseId).toBe('tpl-ex-1');
    });

    it('keeps the ORIGINAL exercise when a block is swapped a second time', async () => {
      const block = record({ id: 'le-1', exerciseId: 'db-bench', replacedExerciseId: 'bench' });
      installTables({ workout_log_exercises: { find: jest.fn().mockResolvedValue(block) } });

      await WorkoutLogExerciseService.replaceLogExercise('le-1', 'machine-press', {
        reason: 'too_hard',
      });

      expect(block).toMatchObject({
        exerciseId: 'machine-press',
        replacedExerciseId: 'bench',
        substitutionReason: 'too_hard',
      });
    });

    it('resets only the still-planned sets to the new exercise load', async () => {
      const block = record({ id: 'le-1', exerciseId: 'bench' });
      const plannedA = record({ id: 's1', weight: 80, completionStatus: 'planned' });
      const plannedB = record({ id: 's2', weight: 80, completionStatus: 'planned' });
      installTables({
        workout_log_exercises: { find: jest.fn().mockResolvedValue(block) },
        workout_log_sets: [plannedA, plannedB],
      });

      await WorkoutLogExerciseService.replaceLogExercise('le-1', 'fly', {
        reason: 'equipment_unavailable',
        plannedWeightKg: 12.5,
      });

      expect(plannedA.weight).toBe(12.5);
      expect(plannedB.weight).toBe(12.5);
      expect(mockDatabase.batch).toHaveBeenCalledWith(block, plannedA, plannedB);
    });

    it('leaves set weights alone when no planned weight is given', async () => {
      const block = record({ id: 'le-1', exerciseId: 'bench' });
      const planned = record({ id: 's1', weight: 80, completionStatus: 'planned' });
      installTables({
        workout_log_exercises: { find: jest.fn().mockResolvedValue(block) },
        workout_log_sets: [planned],
      });

      await WorkoutLogExerciseService.replaceLogExercise('le-1', 'fly', { reason: 'dislike' });

      expect(planned.weight).toBe(80);
      expect(mockDatabase.batch).toHaveBeenCalledWith(block, planned);
    });

    it('is a no-op when the exercise does not change', async () => {
      const block = record({ id: 'le-1', exerciseId: 'bench' });
      installTables({ workout_log_exercises: { find: jest.fn().mockResolvedValue(block) } });

      await WorkoutLogExerciseService.replaceLogExercise('le-1', 'bench', { reason: 'pain' });

      expect(mockDatabase.batch).not.toHaveBeenCalled();
      expect(block.substitutionReason).toBeUndefined();
    });
  });
  describe('saveLogExerciseNote', () => {
    const record = (fields: Record<string, unknown>) => {
      const row: any = { ...fields };
      row.prepareUpdate = jest.fn((updater: (draft: any) => void) => {
        updater(row);
        return row;
      });
      return row;
    };

    it('writes the note onto the log exercise in one batch', async () => {
      const block = record({ id: 'le-1', notes: undefined, updatedAt: 1 });
      installTables({ workout_log_exercises: { find: jest.fn().mockResolvedValue(block) } });

      const result = await WorkoutLogExerciseService.saveLogExerciseNote(
        'le-1',
        '  slow negatives  '
      );

      expect(block.notes).toBe('slow negatives');
      expect(block.updatedAt).toBeGreaterThan(1);
      expect(result).toEqual({ savedToTemplate: false });
      expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
    });

    it('clears the note when it is blank', async () => {
      const block = record({ id: 'le-1', notes: 'old' });
      installTables({ workout_log_exercises: { find: jest.fn().mockResolvedValue(block) } });

      await WorkoutLogExerciseService.saveLogExerciseNote('le-1', '   ');

      expect(block.notes).toBeUndefined();
    });

    it('leaves the template alone unless asked', async () => {
      const block = record({ id: 'le-1', templateExerciseId: 'tpl-1' });
      installTables({ workout_log_exercises: { find: jest.fn().mockResolvedValue(block) } });

      await WorkoutLogExerciseService.saveLogExerciseNote('le-1', 'brace');

      expect(mockDatabase.get.mock.calls.map(([table]) => table)).not.toContain(
        'workout_template_exercises'
      );
    });

    it('copies the note to the template exercise in the SAME batch when asked', async () => {
      const block = record({ id: 'le-1', templateExerciseId: 'tpl-1' });
      const template = record({ id: 'tpl-1', notes: undefined, deletedAt: null });
      installTables({
        workout_log_exercises: { find: jest.fn().mockResolvedValue(block) },
        workout_template_exercises: { find: jest.fn().mockResolvedValue(template) },
      });

      const result = await WorkoutLogExerciseService.saveLogExerciseNote('le-1', 'brace', {
        alsoSaveToTemplate: true,
      });

      expect(template.notes).toBe('brace');
      expect(result).toEqual({ savedToTemplate: true });
      expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
      expect(mockDatabase.batch).toHaveBeenCalledWith(block, template);
    });

    it('reports that the template was not updated when the block was added mid-session', async () => {
      const block = record({ id: 'le-1', templateExerciseId: undefined });
      installTables({ workout_log_exercises: { find: jest.fn().mockResolvedValue(block) } });

      const result = await WorkoutLogExerciseService.saveLogExerciseNote('le-1', 'brace', {
        alsoSaveToTemplate: true,
      });

      expect(result).toEqual({ savedToTemplate: false });
      expect(block.notes).toBe('brace');
    });

    it('does not resurrect a template exercise that has since been deleted', async () => {
      const block = record({ id: 'le-1', templateExerciseId: 'tpl-1' });
      const template = record({ id: 'tpl-1', notes: 'keep me', deletedAt: 123 });
      installTables({
        workout_log_exercises: { find: jest.fn().mockResolvedValue(block) },
        workout_template_exercises: { find: jest.fn().mockResolvedValue(template) },
      });

      const result = await WorkoutLogExerciseService.saveLogExerciseNote('le-1', 'brace', {
        alsoSaveToTemplate: true,
      });

      expect(result).toEqual({ savedToTemplate: false });
      expect(template.notes).toBe('keep me');
      expect(block.notes).toBe('brace');
    });

    it('still saves the session note when the template lookup fails', async () => {
      const block = record({ id: 'le-1', templateExerciseId: 'tpl-1' });
      installTables({
        workout_log_exercises: { find: jest.fn().mockResolvedValue(block) },
        workout_template_exercises: { find: jest.fn().mockRejectedValue(new Error('not found')) },
      });

      const result = await WorkoutLogExerciseService.saveLogExerciseNote('le-1', 'brace', {
        alsoSaveToTemplate: true,
      });

      expect(result).toEqual({ savedToTemplate: false });
      expect(block.notes).toBe('brace');
    });
  });
  describe('warm-up sets', () => {
    const setRecord = (fields: Record<string, unknown>) => {
      const row: any = { weight: 100, reps: 5, restTimeAfter: 60, deletedAt: null, ...fields };
      row.prepareUpdate = jest.fn((updater: (draft: any) => void) => {
        updater(row);
        return row;
      });
      return row;
    };

    function installWorkout(sets: any[]) {
      const created: any[] = [];
      mockDatabase.get.mockImplementation((table: string) => {
        if (table === 'workout_log_exercises') {
          const bench = { id: 'le-bench', workoutLogId: 'wl-1' };
          const squat = { id: 'le-squat', workoutLogId: 'wl-1' };
          return {
            find: jest.fn().mockResolvedValue(bench),
            query: jest
              .fn()
              .mockReturnValue({ fetch: jest.fn().mockResolvedValue([bench, squat]) }),
          } as any;
        }
        if (table === 'workout_log_sets') {
          return {
            query: jest.fn().mockReturnValue({ fetch: jest.fn().mockResolvedValue(sets) }),
            prepareCreate: jest.fn((builder: (record: any) => void) => {
              const record: any = {};
              builder(record);
              created.push(record);
              return record;
            }),
          } as any;
        }
        return collection() as any;
      });
      return created;
    }

    it('inserts warm-ups before the first working set and shifts every later set', async () => {
      const first = setRecord({
        id: 'bench-1',
        logExerciseId: 'le-bench',
        setOrder: 1,
        completionStatus: 'planned',
        setType: 'normal',
      });
      const second = setRecord({
        id: 'bench-2',
        logExerciseId: 'le-bench',
        setOrder: 2,
        completionStatus: 'planned',
        setType: 'normal',
      });
      const squat = setRecord({
        id: 'squat-1',
        logExerciseId: 'le-squat',
        setOrder: 3,
        completionStatus: 'planned',
        setType: 'normal',
      });
      const created = installWorkout([first, second, squat]);

      const added = await WorkoutLogExerciseService.addWarmupSets('le-bench', [
        { weightKg: 40, reps: 5 },
        { weightKg: 60, reps: 3 },
      ]);

      expect(added).toBe(2);
      expect([first.setOrder, second.setOrder, squat.setOrder]).toEqual([3, 4, 5]);
      expect(created.map((set) => set.setOrder)).toEqual([1, 2]);
      expect(created).toEqual([
        expect.objectContaining({
          logExerciseId: 'le-bench',
          weight: 40,
          reps: 5,
          setType: 'warmup',
          completionStatus: 'planned',
        }),
        expect.objectContaining({
          logExerciseId: 'le-bench',
          weight: 60,
          reps: 3,
          setType: 'warmup',
          completionStatus: 'planned',
        }),
      ]);
      expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
    });

    it('anchors on the first set still to be done, leaving finished sets where they are', async () => {
      const done = setRecord({
        id: 'bench-1',
        logExerciseId: 'le-bench',
        setOrder: 1,
        completionStatus: 'performed',
        setType: 'normal',
      });
      const next = setRecord({
        id: 'bench-2',
        logExerciseId: 'le-bench',
        setOrder: 2,
        completionStatus: 'planned',
        setType: 'normal',
      });
      const created = installWorkout([done, next]);

      await WorkoutLogExerciseService.addWarmupSets('le-bench', [{ weightKg: 40, reps: 5 }]);

      expect(done.setOrder).toBe(1);
      expect(next.setOrder).toBe(3);
      expect(created[0].setOrder).toBe(2);
    });

    it('does not stack a second ramp on an exercise that already has warm-ups', async () => {
      const warm = setRecord({
        id: 'w',
        logExerciseId: 'le-bench',
        setOrder: 1,
        completionStatus: 'planned',
        setType: 'warmup',
      });
      const work = setRecord({
        id: 'bench-1',
        logExerciseId: 'le-bench',
        setOrder: 2,
        completionStatus: 'planned',
        setType: 'normal',
      });
      installWorkout([warm, work]);

      expect(
        await WorkoutLogExerciseService.addWarmupSets('le-bench', [{ weightKg: 40, reps: 5 }])
      ).toBe(0);
      expect(mockDatabase.batch).not.toHaveBeenCalled();
    });

    it('adds nothing when no working set is left to warm up for, or nothing is prescribed', async () => {
      const done = setRecord({
        id: 'bench-1',
        logExerciseId: 'le-bench',
        setOrder: 1,
        completionStatus: 'performed',
        setType: 'normal',
      });
      installWorkout([done]);

      expect(
        await WorkoutLogExerciseService.addWarmupSets('le-bench', [{ weightKg: 40, reps: 5 }])
      ).toBe(0);
      expect(await WorkoutLogExerciseService.addWarmupSets('le-bench', [])).toBe(0);
      expect(mockDatabase.batch).not.toHaveBeenCalled();
    });

    it('removes only the warm-ups still to be done', async () => {
      const plannedWarm = setRecord({
        id: 'w1',
        logExerciseId: 'le-bench',
        setOrder: 1,
        completionStatus: 'planned',
        setType: 'warmup',
      });
      const doneWarm = setRecord({
        id: 'w2',
        logExerciseId: 'le-bench',
        setOrder: 2,
        completionStatus: 'performed',
        setType: 'warmup',
      });
      const working = setRecord({
        id: 'bench-1',
        logExerciseId: 'le-bench',
        setOrder: 3,
        completionStatus: 'planned',
        setType: 'normal',
      });
      installWorkout([plannedWarm, doneWarm, working]);

      expect(await WorkoutLogExerciseService.removePlannedWarmupSets('le-bench')).toBe(1);

      expect(plannedWarm.deletedAt).toEqual(expect.any(Number));
      expect(doneWarm.deletedAt).toBeNull();
      expect(working.deletedAt).toBeNull();
    });

    it('does nothing when there are no planned warm-ups to remove', async () => {
      installWorkout([
        setRecord({
          id: 'bench-1',
          logExerciseId: 'le-bench',
          setOrder: 1,
          completionStatus: 'planned',
          setType: 'normal',
        }),
      ]);

      expect(await WorkoutLogExerciseService.removePlannedWarmupSets('le-bench')).toBe(0);
      expect(mockDatabase.batch).not.toHaveBeenCalled();
    });
  });
  describe('extra sets added in a live workout', () => {
    const setRecord = (fields: Record<string, unknown>) => {
      const row: any = { weight: 100, reps: 5, restTimeAfter: 60, deletedAt: null, ...fields };
      row.prepareUpdate = jest.fn((updater: (draft: any) => void) => {
        updater(row);
        return row;
      });
      return row;
    };

    const extraPrescription = (values: { weightKg: number; reps: number }) =>
      serializeSetPrescription({ plan: values, recommendation: values, extra: true });

    function installWorkout(sets: any[]) {
      const created: any[] = [];
      mockDatabase.get.mockImplementation((table: string) => {
        if (table === 'workout_log_exercises') {
          const bench = { id: 'le-bench', workoutLogId: 'wl-1' };
          const squat = { id: 'le-squat', workoutLogId: 'wl-1' };
          return {
            find: jest.fn().mockResolvedValue(bench),
            query: jest
              .fn()
              .mockReturnValue({ fetch: jest.fn().mockResolvedValue([bench, squat]) }),
          } as any;
        }
        if (table === 'workout_log_sets') {
          return {
            query: jest.fn().mockReturnValue({ fetch: jest.fn().mockResolvedValue(sets) }),
            prepareCreate: jest.fn((builder: (record: any) => void) => {
              const record: any = {};
              builder(record);
              created.push(record);
              return record;
            }),
          } as any;
        }
        return collection() as any;
      });
      return created;
    }

    it('leaves every set where it was when the commit fails', async () => {
      const orders: Record<string, number> = { a: 1, b: 2, c: 3 };
      const row = (id: string, logExerciseId: string) => {
        const record: any = {
          id,
          logExerciseId,
          weight: 100,
          reps: 5,
          restTimeAfter: 60,
          deletedAt: null,
          completionStatus: 'planned',
          setType: 'normal',
          _raw: { set_order: orders[id] },
          _preparedState: null,
        };
        Object.defineProperty(record, 'setOrder', {
          get: () => record._raw.set_order,
          set: (value: number) => {
            record._raw.set_order = value;
          },
        });
        record.prepareUpdate = jest.fn((updater: (draft: any) => void) => {
          updater(record);
          return record;
        });
        return record;
      };
      const sets = [row('a', 'le-bench'), row('b', 'le-bench'), row('c', 'le-squat')];
      installWorkout(sets);
      mockDatabase.batch.mockRejectedValueOnce(new Error('disk full'));

      await expect(WorkoutLogExerciseService.addSet('le-bench')).rejects.toThrow('disk full');

      expect(sets.map((set) => set.setOrder)).toEqual([1, 2, 3]);
    });

    it('adds a planned set after the last one, copying the last working set and marking it extra', async () => {
      const first = setRecord({
        id: 'bench-1',
        logExerciseId: 'le-bench',
        setOrder: 1,
        weight: 80,
        reps: 8,
        restTimeAfter: 120,
        completionStatus: 'planned',
        setType: 'normal',
        repsInReserve: 2,
        rirRecorded: true,
      });
      const last = setRecord({
        id: 'bench-2',
        logExerciseId: 'le-bench',
        setOrder: 2,
        weight: 82.5,
        reps: 6,
        restTimeAfter: 150,
        completionStatus: 'planned',
        setType: 'normal',
        repsInReserve: 1,
        rirRecorded: true,
      });
      const created = installWorkout([first, last]);

      expect(await WorkoutLogExerciseService.addSet('le-bench')).toBe(true);

      expect(created).toHaveLength(1);
      expect(created[0]).toMatchObject({
        logExerciseId: 'le-bench',
        weight: 82.5,
        reps: 6,
        restTimeAfter: 150,
        setType: 'normal',
        completionStatus: 'planned',
        setOrder: 3,
      });
      expect(created[0].prescriptionJson).toContain('"extra":true');
    });

    it('moves every later set of the workout up one place and leaves earlier ones alone', async () => {
      const benchOne = setRecord({
        id: 'bench-1',
        logExerciseId: 'le-bench',
        setOrder: 1,
        completionStatus: 'performed',
        setType: 'normal',
      });
      const benchTwo = setRecord({
        id: 'bench-2',
        logExerciseId: 'le-bench',
        setOrder: 2,
        completionStatus: 'planned',
        setType: 'normal',
      });
      const squatOne = setRecord({
        id: 'squat-1',
        logExerciseId: 'le-squat',
        setOrder: 3,
        completionStatus: 'planned',
        setType: 'normal',
      });
      installWorkout([benchOne, benchTwo, squatOne]);

      expect(await WorkoutLogExerciseService.addSet('le-bench')).toBe(true);

      expect(benchOne.setOrder).toBe(1);
      expect(benchTwo.setOrder).toBe(2);
      expect(squatOne.setOrder).toBe(4);
    });

    it('copies the effort target of a planned source set into the new set', async () => {
      const planned = setRecord({
        id: 'bench-1',
        logExerciseId: 'le-bench',
        setOrder: 1,
        completionStatus: 'planned',
        setType: 'normal',
        repsInReserve: 2,
        rirRecorded: true,
      });
      const created = installWorkout([planned]);

      await WorkoutLogExerciseService.addSet('le-bench');

      expect(created[0]).toMatchObject({ repsInReserve: 2, rirRecorded: true });
    });

    it('leaves the new set unrated when the source set was already performed', async () => {
      const performed = setRecord({
        id: 'bench-1',
        logExerciseId: 'le-bench',
        setOrder: 1,
        completionStatus: 'performed',
        setType: 'normal',
        repsInReserve: 3,
        rirRecorded: true,
      });
      const created = installWorkout([performed]);

      await WorkoutLogExerciseService.addSet('le-bench');

      expect(created[0]).toMatchObject({ repsInReserve: 0, rirRecorded: false });
      expect(created[0].completionStatus).toBe('planned');
    });

    it('makes the new set a normal set when the exercise only has warm-ups', async () => {
      const warmup = setRecord({
        id: 'bench-w1',
        logExerciseId: 'le-bench',
        setOrder: 1,
        completionStatus: 'planned',
        setType: 'warmup',
      });
      const created = installWorkout([warmup]);

      expect(await WorkoutLogExerciseService.addSet('le-bench')).toBe(true);

      expect(created[0].setType).toBe('normal');
    });

    it('writes nothing and returns false when the exercise has no sets', async () => {
      const created = installWorkout([]);

      expect(await WorkoutLogExerciseService.addSet('le-bench')).toBe(false);

      expect(created).toHaveLength(0);
      expect(mockDatabase.batch).not.toHaveBeenCalled();
    });

    it('soft-deletes a planned extra set', async () => {
      const extra = setRecord({
        id: 'extra-1',
        completionStatus: 'planned',
        prescriptionJson: extraPrescription({ weightKg: 100, reps: 5 }),
      });
      installTables({ workout_log_sets: { find: jest.fn().mockResolvedValue(extra) } });

      expect(await WorkoutLogExerciseService.removeExtraSet('extra-1')).toBe(true);

      expect(extra.deletedAt).toEqual(expect.any(Number));
      expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
    });

    it('refuses to remove a set that was not added as an extra', async () => {
      const planned = setRecord({
        id: 'bench-1',
        completionStatus: 'planned',
        prescriptionJson: serializeSetPrescription({
          plan: { weightKg: 100, reps: 5 },
          recommendation: { weightKg: 100, reps: 5 },
        }),
      });
      installTables({ workout_log_sets: { find: jest.fn().mockResolvedValue(planned) } });

      expect(await WorkoutLogExerciseService.removeExtraSet('bench-1')).toBe(false);

      expect(planned.deletedAt).toBeNull();
      expect(mockDatabase.batch).not.toHaveBeenCalled();
    });

    it('refuses to remove an extra set that was already performed', async () => {
      const performed = setRecord({
        id: 'extra-1',
        completionStatus: 'performed',
        prescriptionJson: extraPrescription({ weightKg: 100, reps: 5 }),
      });
      installTables({ workout_log_sets: { find: jest.fn().mockResolvedValue(performed) } });

      expect(await WorkoutLogExerciseService.removeExtraSet('extra-1')).toBe(false);

      expect(performed.deletedAt).toBeNull();
      expect(mockDatabase.batch).not.toHaveBeenCalled();
    });
  });
});
