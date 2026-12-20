import { settingsGetMock } from './settingsGetMock';
import { database } from '@/database/database-instance';
import { GymService } from '@/database/services/GymService';
import { SettingsService } from '@/database/services/SettingsService';
import { WorkoutProgressionService } from '@/database/services/WorkoutProgressionService';
import { serializeSetPrescription } from '@/utils/setPrescription';
import { kgToDisplay } from '@/utils/unitConversion';

jest.mock('@nozbe/watermelondb', () => ({
  Q: {
    where: jest.fn((field: string, condition: any) => ({ field, condition })),
    on: jest.fn((table: string, clauses: unknown) => ({ table, clauses })),
    eq: jest.fn((value: any) => value),
    notEq: jest.fn((value: any) => value),
    gte: jest.fn((value: any) => value),
    lt: jest.fn((value: any) => value),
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

describe('WorkoutProgressionService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDatabase.get.mockReset();
    mockDatabase.get.mockReturnValue(collection() as any);
  });

  describe('start-of-workout progression', () => {
    const planned = (id: string, fields: Record<string, unknown> = {}) => {
      const row: any = {
        id,
        logExerciseId: 'le-bench',
        weight: 60,
        reps: 8,
        setOrder: 1,
        completionStatus: 'planned',
        setType: 'normal',
        adjustmentJson: undefined,
        deletedAt: null,
        ...fields,
      };
      row.prepareUpdate = jest.fn((updater: (draft: any) => void) => {
        updater(row);
        return row;
      });
      return row;
    };

    const bench = { id: 'bench', equipmentType: 'barbell', mechanicType: 'compound' };

    function installHistory(options: {
      sets: any[];
      previousSets?: any[];
      earlierSets?: any[];
      exercise?: Record<string, unknown>;
      userSettings?: any[];
      onHistoryRead?: () => void;
      completedAt?: { previous: number; earlier: number };
    }) {
      const previousLogExercise = { id: 'prev-le', workoutLogId: 'wl-prev', createdAt: 2 };
      const earlierLogExercise = { id: 'earlier-le', workoutLogId: 'wl-earlier', createdAt: 1 };
      mockDatabase.get.mockImplementation((table: string) => {
        if (table === 'exercise_user_settings') {
          return collection({ fetch: jest.fn().mockResolvedValue(options.userSettings ?? []) });
        }
        if (table === 'workout_logs') {
          return collection({
            fetch: jest.fn().mockResolvedValue(
              options.completedAt
                ? [
                    { id: 'wl-prev', completedAt: options.completedAt.previous },
                    { id: 'wl-earlier', completedAt: options.completedAt.earlier },
                  ]
                : []
            ),
          }) as any;
        }
        if (table === 'workout_log_exercises') {
          return {
            query: jest.fn((...clauses: any[]) => ({
              fetch: jest.fn(async () => {
                if (!clauses.some((c) => c?.field === 'exercise_id')) {
                  return [{ id: 'le-bench', exerciseId: 'bench' }];
                }
                options.onHistoryRead?.();
                if (!options.previousSets) {
                  return [];
                }
                return options.earlierSets
                  ? [previousLogExercise, earlierLogExercise]
                  : [previousLogExercise];
              }),
            })),
          } as any;
        }
        if (table === 'workout_log_sets') {
          return {
            query: jest.fn((...clauses: any[]) => ({
              fetch: jest.fn(async () => {
                const ids: unknown[] =
                  clauses.find((c) => c?.field === 'log_exercise_id')?.condition ?? [];
                if (
                  ![ids]
                    .flat()
                    .some((id) => id === previousLogExercise.id || id === earlierLogExercise.id)
                ) {
                  return options.sets;
                }
                const tag = (rows: any[] | undefined, logExerciseId: string) =>
                  (rows ?? []).map((set) => ({ logExerciseId, ...set }));
                return [
                  ...tag(options.previousSets, previousLogExercise.id),
                  ...tag(options.earlierSets, earlierLogExercise.id),
                ];
              }),
            })),
          } as any;
        }
        if (table === 'exercises') {
          return {
            query: jest.fn(() => ({
              fetch: jest.fn().mockResolvedValue([{ ...bench, ...options.exercise }]),
            })),
          } as any;
        }
        return collection() as any;
      });
    }

    const lastSession = (weight: number, repsInReserve: number) => [
      { weight, reps: 8, repsInReserve, setOrder: 1, completionStatus: 'performed' },
      { weight, reps: 8, repsInReserve, setOrder: 2, completionStatus: 'performed' },
    ];

    beforeEach(() => {
      jest
        .spyOn(SettingsService, 'get')
        .mockImplementation(settingsGetMock({ workoutAutonomy: 'suggest' }));
      jest.spyOn(SettingsService, 'getProgressionMode').mockResolvedValue('weight_first');
      jest.spyOn(SettingsService, 'getUnits').mockResolvedValue('metric');
      jest.spyOn(GymService, 'getActiveGym').mockResolvedValue(null);
    });
    afterEach(() => jest.restoreAllMocks());

    it('starts straight sets from how the last session went and records why', async () => {
      const sets = [
        planned('s1', { setOrder: 1 }),
        planned('s2', { setOrder: 2 }),
        planned('s3', { setOrder: 3 }),
      ];
      installHistory({ sets, previousSets: lastSession(62, 4) });

      const changed = await WorkoutProgressionService.applyStartProgression('wl-1');

      expect(changed).toBe(3);
      for (const set of sets) {
        expect(set.weight).toBe(65);
        expect(set.reps).toBe(8);
        expect(JSON.parse(set.adjustmentJson)).toMatchObject({
          cause: 'progression',
          field: 'weight',
          from: 60,
          to: 65,
          plan: { weightKg: 60, reps: 8 },
          last: { weightKg: 62, reps: 8, averageRepsInReserve: 4 },
        });
      }
      expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
    });

    it('progresses a barbell lift shown in pounds on the pound plate grid, even on a metric account', async () => {
      const sets = [planned('s1', { weight: 60 })];
      installHistory({
        sets,
        previousSets: lastSession(62, 4),
        userSettings: [{ exerciseId: 'bench', weightUnit: 'lbs' }],
      });

      await WorkoutProgressionService.applyStartProgression('wl-1');

      expect(kgToDisplay(sets[0].weight, 'imperial')).toBeCloseTo(140, 6);
    });

    it('reads history before opening the writer, so the write lock is not held across it', async () => {
      const events: string[] = [];
      mockDatabase.write.mockImplementationOnce(async (callback: any) => {
        events.push('write');
        return callback({});
      });
      installHistory({
        sets: [planned('s1')],
        previousSets: lastSession(62, 4),
        onHistoryRead: () => events.push('history'),
      });

      await WorkoutProgressionService.applyStartProgression('wl-1');

      expect(events).toEqual(['history', 'write']);
    });

    it('does not open a writer at all when no exercise has history', async () => {
      installHistory({ sets: [planned('s1')] });

      expect(await WorkoutProgressionService.applyStartProgression('wl-1')).toBe(0);
      expect(mockDatabase.write).not.toHaveBeenCalled();
    });

    it('does nothing in manual mode: the plan is copied exactly as it always was', async () => {
      jest
        .spyOn(SettingsService, 'get')
        .mockImplementation(settingsGetMock({ workoutAutonomy: 'manual' }));
      const sets = [planned('s1')];
      installHistory({ sets, previousSets: lastSession(62, 4) });

      expect(await WorkoutProgressionService.applyStartProgression('wl-1')).toBe(0);

      expect(sets[0].weight).toBe(60);
      expect(sets[0].adjustmentJson).toBeUndefined();
      expect(mockDatabase.write).not.toHaveBeenCalled();
    });

    it('leaves an exercise with no history exactly as planned', async () => {
      const sets = [planned('s1')];
      installHistory({ sets });

      expect(await WorkoutProgressionService.applyStartProgression('wl-1')).toBe(0);

      expect(sets[0]).toMatchObject({ weight: 60, reps: 8 });
    });

    it('does not touch a workout that has already begun, or was already progressed', async () => {
      installHistory({
        sets: [
          planned('done', { completionStatus: 'performed' }),
          planned('next', { setOrder: 2 }),
        ],
        previousSets: lastSession(62, 4),
      });
      expect(await WorkoutProgressionService.applyStartProgression('wl-1')).toBe(0);

      mockDatabase.get.mockReset();
      installHistory({
        sets: [planned('s1', { adjustmentJson: '{"cause":"progression"}' })],
        previousSets: lastSession(62, 4),
      });
      expect(await WorkoutProgressionService.applyStartProgression('wl-1')).toBe(0);
    });

    it('leaves warm-ups and a pyramid exactly as planned', async () => {
      const warm = planned('warm', { setType: 'warmup', weight: 30, reps: 5, setOrder: 1 });
      const top = planned('top', { weight: 60, reps: 8, setOrder: 2 });
      const backOff = planned('back-off', { weight: 50, reps: 10, setOrder: 3 });
      installHistory({ sets: [warm, top, backOff], previousSets: lastSession(62, 4) });

      await WorkoutProgressionService.applyStartProgression('wl-1');

      expect(warm.weight).toBe(30);
      expect(top.weight).toBe(65);
      expect(backOff.weight).toBe(50);
    });

    it('holds the load after a single session with nothing left in reserve', async () => {
      const sets = [planned('s1')];
      installHistory({ sets, previousSets: lastSession(70, 0) });

      await WorkoutProgressionService.applyStartProgression('wl-1');

      expect(sets[0].weight).toBe(70);
      expect(JSON.parse(sets[0].adjustmentJson)).toMatchObject({ cause: 'repeat', to: 70 });
    });

    it('deloads by 10% after two sessions in a row with nothing left in reserve', async () => {
      const sets = [planned('s1')];
      installHistory({ sets, previousSets: lastSession(70, 0), earlierSets: lastSession(70, 0) });

      await WorkoutProgressionService.applyStartProgression('wl-1');

      expect(sets[0].weight).toBe(62.5);
      expect(JSON.parse(sets[0].adjustmentJson)).toMatchObject({
        cause: 'deload',
        field: 'weight',
        from: 60,
        to: 62.5,
        last: { weightKg: 70, averageRepsInReserve: 0 },
      });
    });

    it('repeats last time instead of a stale plan when it was about right', async () => {
      const sets = [planned('s1')];
      installHistory({ sets, previousSets: lastSession(70, 1) });

      await WorkoutProgressionService.applyStartProgression('wl-1');

      expect(sets[0].weight).toBe(70);
      expect(JSON.parse(sets[0].adjustmentJson)).toMatchObject({
        cause: 'repeat',
        from: 60,
        to: 70,
      });
    });

    it('takes "last time" from the latest workout, not the latest row written', async () => {
      const sets = [planned('s1')];
      installHistory({
        sets,
        previousSets: lastSession(62, 4),
        earlierSets: lastSession(80, 1),
        completedAt: { previous: 100, earlier: 200 },
      });

      await WorkoutProgressionService.applyStartProgression('wl-1');

      expect(sets[0].weight).toBe(80);
      expect(JSON.parse(sets[0].adjustmentJson)).toMatchObject({ cause: 'repeat', to: 80 });
    });

    it('does not count an added set that was never performed against the last session', async () => {
      const extraPlanned = {
        weight: 62,
        reps: 8,
        restTimeAfter: 60,
        completionStatus: 'planned',
        setType: 'normal',
        setOrder: 3,
        prescriptionJson: serializeSetPrescription({
          plan: { weightKg: 62, reps: 8 },
          recommendation: { weightKg: 62, reps: 8 },
          extra: true,
        }),
      };

      const withoutExtra = planned('s1');
      installHistory({ sets: [withoutExtra], previousSets: lastSession(62, 4) });
      await WorkoutProgressionService.applyStartProgression('wl-1');

      const withExtra = planned('s1');
      installHistory({
        sets: [withExtra],
        previousSets: [...lastSession(62, 4), extraPlanned],
      });
      await WorkoutProgressionService.applyStartProgression('wl-1');

      expect(withoutExtra.weight).toBeGreaterThan(62);
      expect(withExtra.weight).toBe(withoutExtra.weight);
    });

    it('counts an added set that was performed as part of the last session', async () => {
      const extraPerformed = {
        weight: 62,
        reps: 5,
        restTimeAfter: 60,
        completionStatus: 'performed',
        setType: 'normal',
        repsInReserve: 0,
        rirRecorded: true,
        setOrder: 3,
        prescriptionJson: serializeSetPrescription({
          plan: { weightKg: 62, reps: 5 },
          recommendation: { weightKg: 62, reps: 5 },
          extra: true,
        }),
      };

      const withoutExtra = planned('s1');
      installHistory({ sets: [withoutExtra], previousSets: lastSession(62, 4) });
      await WorkoutProgressionService.applyStartProgression('wl-1');

      const withExtra = planned('s1');
      installHistory({
        sets: [withExtra],
        previousSets: [...lastSession(62, 4), extraPerformed],
      });
      await WorkoutProgressionService.applyStartProgression('wl-1');

      expect(withoutExtra.weight).toBeGreaterThan(62);
      expect(withExtra.weight).not.toBe(withoutExtra.weight);
    });

    it('leaves a set alone when the target already equals the plan', async () => {
      const sets = [planned('s1', { weight: 70 })];
      installHistory({ sets, previousSets: lastSession(70, 1) });

      expect(await WorkoutProgressionService.applyStartProgression('wl-1')).toBe(0);
      expect(sets[0].adjustmentJson).toBeUndefined();
    });

    it('skips cardio and mobility, which have no load and reps to progress', async () => {
      const sets = [planned('s1')];
      installHistory({
        sets,
        previousSets: lastSession(62, 4),
        exercise: { mechanicType: 'cardio' },
      });

      expect(await WorkoutProgressionService.applyStartProgression('wl-1')).toBe(0);
    });

    it('surfaces a write failure to its caller, which is why startWorkoutFromTemplate wraps it', async () => {
      const sets = [planned('s1')];
      installHistory({ sets, previousSets: lastSession(62, 4) });
      mockDatabase.write.mockRejectedValueOnce(new Error('db busy'));

      await expect(WorkoutProgressionService.applyStartProgression('wl-1')).rejects.toThrow(
        'db busy'
      );
    });

    it('reverts a progression to what the user did last time and clears the explanation', async () => {
      const set = planned('s1', {
        weight: 65,
        adjustmentJson: JSON.stringify({
          cause: 'progression',
          field: 'weight',
          from: 60,
          to: 65,
          plan: { weightKg: 60, reps: 8 },
          last: { weightKg: 62, reps: 7, averageRepsInReserve: 4 },
          now: { weightKg: 65, reps: 8 },
        }),
      });
      installHistory({ sets: [set] });

      expect(await WorkoutProgressionService.revertStartAdjustment('le-bench')).toBe(1);

      expect(set).toMatchObject({ weight: 62, reps: 7, adjustmentJson: undefined });
    });

    it('reverts a repeat — which already is last time — to the plan', async () => {
      const set = planned('s1', {
        weight: 62,
        adjustmentJson: JSON.stringify({
          cause: 'repeat',
          field: 'weight',
          from: 60,
          to: 62,
          plan: { weightKg: 60, reps: 8 },
          last: { weightKg: 62, reps: 8, averageRepsInReserve: 2 },
          now: { weightKg: 62, reps: 8 },
        }),
      });
      installHistory({ sets: [set] });

      await WorkoutProgressionService.revertStartAdjustment('le-bench');

      expect(set).toMatchObject({ weight: 60, reps: 8 });
    });

    it('ignores sets with no adjustment, a corrupt one, or that are no longer planned', async () => {
      const plain = planned('plain');
      const corrupt = planned('corrupt', { adjustmentJson: 'not json' });
      const done = planned('done', {
        completionStatus: 'performed',
        adjustmentJson: '{"cause":"progression"}',
      });
      installHistory({ sets: [plain, corrupt, done] });

      expect(await WorkoutProgressionService.revertStartAdjustment('le-bench')).toBe(0);
      expect(mockDatabase.batch).not.toHaveBeenCalled();
    });

    describe('a repeat or lighter week chosen in the Weekly Review', () => {
      function installWeek(
        decision: 'repeat' | 'lighter',
        window = { from: Date.now() - 1000, until: Date.now() + 10_000_000 }
      ) {
        const base = mockDatabase.get.getMockImplementation()!;
        mockDatabase.get.mockImplementation((table: string) =>
          table === 'weekly_reviews'
            ? (collection({
                fetch: jest.fn().mockResolvedValue([
                  {
                    id: 'review-1',
                    trainingDecision: decision,
                    trainingJson: JSON.stringify({
                      decision,
                      recommended: 'progress',
                      reasons: [],
                      goals: [],
                      window,
                    }),
                  },
                ]),
              }) as any)
            : base(table)
        );
      }
      const four = () => [1, 2, 3, 4].map((n) => planned(`s${n}`, { setOrder: n }));

      it('lightens loads, drops the trailing third of the sets and aims for plenty in reserve', async () => {
        const sets = four();
        installHistory({ sets, previousSets: lastSession(62, 1) });
        installWeek('lighter');

        await WorkoutProgressionService.applyStartProgression('wl-1');

        const live = sets.filter((set) => !set.deletedAt);
        expect(live.map((set) => set.id)).toEqual(['s1', 's2', 's3']);
        expect(sets[3].deletedAt).toEqual(expect.any(Number));
        const expected = [55, 55, 52.5];
        for (const [index, set] of live.entries()) {
          expect(set.weight).toBe(expected[index]);
          expect(set.reps).toBe(8);
          expect(set.repsInReserve).toBe(4);
          expect(JSON.parse(set.adjustmentJson)).toMatchObject({
            cause: 'deload',
            source: 'weekly_review',
            plan: { weightKg: 60, reps: 8 },
            now: { weightKg: expected[index], reps: 8 },
          });
          expect(JSON.parse(set.prescriptionJson)).toMatchObject({ workingSetCount: 3 });
        }
        expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
      });

      it('lightens an exercise added or swapped in mid-session, instead of progressing it', async () => {
        installHistory({ sets: four(), previousSets: lastSession(62, 4) });
        installWeek('lighter');
        const exercise = { ...bench, id: 'bench' } as any;

        const projection = await WorkoutProgressionService.projectAdHocExercise(exercise);

        expect(projection?.sets.length).toBeGreaterThan(0);
        for (const set of projection!.sets) {
          expect(set.weight).toBeLessThan(62);
        }
      });

      it('undo restores the whole plan: dropped sets, loads and the planned reps in reserve', async () => {
        const sets = four().map((set) => Object.assign(set, { repsInReserve: 1 }));
        installHistory({ sets, previousSets: lastSession(62, 1) });
        installWeek('lighter');
        await WorkoutProgressionService.applyStartProgression('wl-1');
        expect(sets.filter((set) => !set.deletedAt)).toHaveLength(3);

        await WorkoutProgressionService.revertStartAdjustment('le-bench');

        expect(sets.every((set) => !set.deletedAt)).toBe(true);
        for (const set of sets) {
          expect(set).toMatchObject({ weight: 60, reps: 8, repsInReserve: 1 });
        }
        expect(JSON.parse(sets[0].prescriptionJson)).toMatchObject({
          workingSetCount: 4,
          override: 'plan',
        });
        expect(JSON.parse(sets[0].prescriptionJson).droppedSetIds).toBeUndefined();
      });

      it('undo does not resurrect a set the user deleted themselves', async () => {
        const sets = four();
        installHistory({ sets, previousSets: lastSession(62, 1) });
        installWeek('lighter');
        await WorkoutProgressionService.applyStartProgression('wl-1');
        const deletedByUser = planned('user-deleted', { setOrder: 5, deletedAt: 123 });
        sets.push(deletedByUser);

        await WorkoutProgressionService.revertStartAdjustment('le-bench');

        expect(deletedByUser.deletedAt).toBe(123);
        expect(sets[3].deletedAt).toBeUndefined();
      });

      it('applies in manual mode, because the user chose it', async () => {
        jest
          .spyOn(SettingsService, 'get')
          .mockImplementation(settingsGetMock({ workoutAutonomy: 'manual' }));
        const sets = four();
        installHistory({ sets, previousSets: lastSession(62, 1) });
        installWeek('lighter');

        await WorkoutProgressionService.applyStartProgression('wl-1');

        expect(sets[0].weight).toBe(55);
        expect(sets[3].deletedAt).toEqual(expect.any(Number));
      });

      it('lightens an exercise with no history from its own plan', async () => {
        const sets = four();
        installHistory({ sets });
        installWeek('lighter');

        await WorkoutProgressionService.applyStartProgression('wl-1');

        expect(sets[0].weight).toBeLessThan(60);
        expect(sets.filter((set) => !set.deletedAt)).toHaveLength(3);
      });

      it('repeats last session instead of progressing, and keeps every set', async () => {
        const sets = [planned('s1'), planned('s2', { setOrder: 2 })];
        installHistory({ sets, previousSets: lastSession(62, 4) });
        installWeek('repeat');

        await WorkoutProgressionService.applyStartProgression('wl-1');

        for (const set of sets) {
          expect(set).toMatchObject({ weight: 62, reps: 8 });
          expect(set.deletedAt).toBeNull();
          expect(JSON.parse(set.adjustmentJson)).toMatchObject({
            cause: 'repeat',
            source: 'weekly_review',
          });
        }
      });

      it('leaves an exercise with no history alone when repeating', async () => {
        const sets = [planned('s1')];
        installHistory({ sets });
        installWeek('repeat');

        await WorkoutProgressionService.applyStartProgression('wl-1');

        expect(sets[0]).toMatchObject({ weight: 60, reps: 8 });
        expect(sets[0].adjustmentJson).toBeUndefined();
      });

      it('does nothing once the window is over', async () => {
        const sets = four();
        installHistory({ sets, previousSets: lastSession(62, 1) });
        installWeek('lighter', { from: Date.now() - 2000, until: Date.now() - 1000 });

        await WorkoutProgressionService.applyStartProgression('wl-1');

        expect(sets.every((set) => !set.deletedAt)).toBe(true);
      });

      it('does not touch warm-ups', async () => {
        const warm = planned('warm', { setType: 'warmup', weight: 30, reps: 5, setOrder: 0 });
        const sets = [warm, ...four()];
        installHistory({ sets, previousSets: lastSession(62, 1) });
        installWeek('lighter');

        await WorkoutProgressionService.applyStartProgression('wl-1');

        expect(warm).toMatchObject({ weight: 30, reps: 5 });
        expect(warm.deletedAt).toBeNull();
      });

      it('leaves a lighter week out of the history the next progression is built from', async () => {
        const lighterWindow = { from: 1000, until: 9000 };
        const sets = [planned('s1')];
        installHistory({
          sets,
          previousSets: lastSession(56, 4),
          earlierSets: lastSession(62, 2),
          completedAt: { previous: 5000, earlier: 500 },
        });
        installWeek('lighter', lighterWindow);
        jest.spyOn(Date, 'now').mockReturnValue(20_000);

        await WorkoutProgressionService.applyStartProgression('wl-1');

        expect(sets[0].weight).toBeGreaterThanOrEqual(62);
      });
    });

    describe('a comeback ramp after a long break', () => {
      const today = new Date();
      const startedAt = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
      const DAY = 86_400_000;
      const comebackState = (patch: Record<string, unknown> = {}) => ({
        status: 'active' as const,
        track: 'both' as const,
        startedAt,
        baseBefore: startedAt,
        endedAt: null,
        adaptive: { durationWeeks: 4, outcomes: [] },
        answers: { breakLength: '1to3m' as const },
        minimumDays: [],
        offerDismissal: null,
        ...patch,
      });
      const useComeback = (state: ReturnType<typeof comebackState>, autonomy = 'suggest') =>
        jest
          .spyOn(SettingsService, 'get')
          .mockImplementation(
            settingsGetMock({ workoutAutonomy: autonomy as any, comebackState: state })
          );
      const four = () => [1, 2, 3, 4].map((n) => planned(`s${n}`, { setOrder: n }));
      const preBreak = (weight: number) =>
        [1, 2, 3, 4].map((n) => ({
          weight,
          reps: 8,
          repsInReserve: 2,
          setOrder: n,
          completionStatus: 'performed',
        }));

      function installComebackHistory(options: {
        sets: any[];
        preBreakSets?: any[];
        comebackSets?: any[];
        comebackVariant?: string;
      }) {
        const pre = { id: 'pre-le', workoutLogId: 'wl-pre', createdAt: 1 };
        const cb = { id: 'cb-le', workoutLogId: 'wl-cb', createdAt: 2 };
        mockDatabase.get.mockImplementation((table: string) => {
          if (table === 'workout_logs') {
            return collection({
              fetch: jest.fn().mockResolvedValue([
                { id: 'wl-pre', completedAt: startedAt - 30 * DAY },
                {
                  id: 'wl-cb',
                  completedAt: startedAt + 3_600_000,
                  sessionVariant: options.comebackVariant,
                },
              ]),
            }) as any;
          }
          if (table === 'workout_log_exercises') {
            return {
              query: jest.fn((...clauses: any[]) => ({
                fetch: jest.fn(async () => {
                  if (!clauses.some((c) => c?.field === 'exercise_id')) {
                    return [{ id: 'le-bench', exerciseId: 'bench' }];
                  }
                  const filtered = clauses.some(
                    (c) =>
                      c?.table === 'workout_logs' &&
                      c.clauses.some(
                        (inner: any) =>
                          inner.field === 'completed_at' && typeof inner.condition === 'number'
                      )
                  );
                  const rows = [
                    ...(options.comebackSets && !filtered ? [cb] : []),
                    ...(options.preBreakSets ? [pre] : []),
                  ];
                  return rows;
                }),
              })),
            } as any;
          }
          if (table === 'workout_log_sets') {
            return {
              query: jest.fn((...clauses: any[]) => ({
                fetch: jest.fn(async () => {
                  const ids: unknown[] = [
                    clauses.find((c) => c?.field === 'log_exercise_id')?.condition ?? [],
                  ].flat();
                  if (!ids.includes('pre-le') && !ids.includes('cb-le')) {
                    return options.sets;
                  }
                  const tag = (rows: any[] | undefined, id: string) =>
                    ids.includes(id)
                      ? (rows ?? []).map((set) => ({ logExerciseId: id, ...set }))
                      : [];
                  return [
                    ...tag(options.preBreakSets, 'pre-le'),
                    ...tag(options.comebackSets, 'cb-le'),
                  ];
                }),
              })),
            } as any;
          }
          if (table === 'exercise_user_settings') {
            return collection({ fetch: jest.fn().mockResolvedValue([]) }) as any;
          }
          if (table === 'exercises') {
            return {
              query: jest.fn(() => ({ fetch: jest.fn().mockResolvedValue([bench]) })),
            } as any;
          }
          return collection() as any;
        });
      }

      it('eases the pre-break load, caps the sets and aims for plenty in reserve', async () => {
        useComeback(comebackState());
        const sets = four();
        installComebackHistory({ sets, preBreakSets: preBreak(100) });

        await WorkoutProgressionService.applyStartProgression('wl-1');

        const live = sets.filter((set) => !set.deletedAt);
        expect(live.map((set) => set.id)).toEqual(['s1', 's2']);
        for (const set of live) {
          expect(set).toMatchObject({ weight: 80, reps: 8, repsInReserve: 4 });
          expect(JSON.parse(set.adjustmentJson)).toMatchObject({
            cause: 'deload',
            source: 'comeback',
            comeback: { week: 1, percent: 80, targetRir: 4 },
            plan: { weightKg: 60, reps: 8 },
            now: { weightKg: 80, reps: 8 },
          });
          expect(JSON.parse(set.prescriptionJson)).toMatchObject({ workingSetCount: 2 });
        }
        expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
      });

      it('reads the baseline strictly before baseBefore, in the query', async () => {
        useComeback(comebackState({ startedAt: startedAt + 7 * DAY, baseBefore: startedAt }));
        const { Q } = jest.requireMock('@nozbe/watermelondb');
        installComebackHistory({ sets: four(), preBreakSets: preBreak(100) });

        await WorkoutProgressionService.applyStartProgression('wl-1');

        expect(Q.lt).toHaveBeenCalledWith(startedAt);
        expect(Q.lt).not.toHaveBeenCalledWith(startedAt + 7 * DAY);
      });

      it('applies in manual mode, because the user opted in', async () => {
        useComeback(comebackState(), 'manual');
        const sets = four();
        installComebackHistory({ sets, preBreakSets: preBreak(100) });

        await WorkoutProgressionService.applyStartProgression('wl-1');

        expect(sets[0].weight).toBe(80);
      });

      it('beats a lighter week chosen in the Weekly Review', async () => {
        useComeback(comebackState());
        const sets = four();
        installComebackHistory({ sets, preBreakSets: preBreak(100) });
        const base = mockDatabase.get.getMockImplementation()!;
        mockDatabase.get.mockImplementation((table: string) =>
          table === 'weekly_reviews'
            ? (collection({
                fetch: jest.fn().mockResolvedValue([
                  {
                    id: 'review-1',
                    trainingDecision: 'lighter',
                    trainingJson: JSON.stringify({
                      decision: 'lighter',
                      recommended: 'progress',
                      reasons: [],
                      goals: [],
                      window: { from: Date.now() - 1000, until: Date.now() + 10_000_000 },
                    }),
                  },
                ]),
              }) as any)
            : base(table)
        );

        await WorkoutProgressionService.applyStartProgression('wl-1');

        expect(JSON.parse(sets[0].adjustmentJson).source).toBe('comeback');
        expect(sets[0].weight).toBe(80);
      });

      it('keeps the prescribed load within the comeback cap even after a heavier set', async () => {
        useComeback(comebackState());
        const sets = four();
        installComebackHistory({
          sets,
          preBreakSets: preBreak(100),
          comebackSets: preBreak(90),
        });

        await WorkoutProgressionService.applyStartProgression('wl-1');

        expect(sets[0].weight).toBe(80);
      });

      it.each(['quick_comeback', 'adaptive_10'])(
        'does not cap the next full workout from a %s session',
        async (comebackVariant) => {
          useComeback(
            comebackState({
              adaptive: {
                durationWeeks: 4,
                outcomes: [1, 2].map((calendarWeek) => ({
                  calendarWeek,
                  goal: 'workouts' as const,
                  done: 2,
                  target: 2,
                })),
              },
            })
          );
          const sets = four();
          installComebackHistory({
            sets,
            preBreakSets: preBreak(100),
            comebackSets: preBreak(90).slice(0, 1),
            comebackVariant,
          });
          await WorkoutProgressionService.applyStartProgression('wl-1');
          expect(sets.filter((set) => !set.deletedAt)).toHaveLength(3);
          expect(JSON.parse(sets[0].prescriptionJson)).toMatchObject({ workingSetCount: 3 });
        }
      );

      it.each(['quick_comeback', 'adaptive_20'])(
        'builds the next workout from what was lifted in a %s session',
        async (comebackVariant) => {
          useComeback(comebackState({ status: 'none', startedAt: null, baseBefore: null }));
          const sets = four();
          installComebackHistory({
            sets,
            preBreakSets: preBreak(100),
            comebackSets: preBreak(70).slice(0, 1),
            comebackVariant,
          });

          await WorkoutProgressionService.applyStartProgression('wl-1');

          expect(sets[0].weight).toBeGreaterThanOrEqual(70);
          expect(sets[0].weight).toBeLessThan(100);
          expect(sets.every((set) => !set.deletedAt)).toBe(true);
        }
      );

      it('keeps the full set count for an exercise added after a shorter session', async () => {
        useComeback(comebackState({ status: 'none', startedAt: null, baseBefore: null }));
        installComebackHistory({
          sets: four(),
          preBreakSets: preBreak(100),
          comebackSets: preBreak(70).slice(0, 1),
          comebackVariant: 'quick_comeback',
        });

        const projection = await WorkoutProgressionService.projectAdHocExercise(bench as any);

        expect(projection!.sets).toHaveLength(4);
        expect(projection!.sets.every((set) => set.weight < 100)).toBe(true);
      });

      it('does not hold progression after a week that was credited as attended', async () => {
        useComeback(
          comebackState({
            adaptive: {
              durationWeeks: 4,
              outcomes: [
                {
                  calendarWeek: 1,
                  goal: 'workouts' as const,
                  done: 0,
                  target: 2,
                  attendanceCredited: true,
                },
              ],
            },
          })
        );
        const sets = four();
        installComebackHistory({
          sets,
          preBreakSets: preBreak(100),
          comebackSets: preBreak(80)
            .slice(0, 2)
            .map((set) => ({ ...set, repsInReserve: 4 })),
        });

        await WorkoutProgressionService.applyStartProgression('wl-1');

        expect(sets[0]).toMatchObject({ weight: 80, reps: 9 });
      });

      it('does not ease an exercise with no pre-break history, only its sets and effort', async () => {
        useComeback(comebackState());
        const sets = four();
        installComebackHistory({ sets });

        await WorkoutProgressionService.applyStartProgression('wl-1');

        const live = sets.filter((set) => !set.deletedAt);
        expect(live).toHaveLength(2);
        for (const set of live) {
          expect(set).toMatchObject({ weight: 60, reps: 8, repsInReserve: 4 });
          expect(set.adjustmentJson).toBeUndefined();
        }
      });

      it('undo restores the whole plan: dropped sets, loads and reps in reserve', async () => {
        useComeback(comebackState());
        const sets = four().map((set) => Object.assign(set, { repsInReserve: 1 }));
        installComebackHistory({ sets, preBreakSets: preBreak(100) });
        await WorkoutProgressionService.applyStartProgression('wl-1');
        expect(sets.filter((set) => !set.deletedAt)).toHaveLength(2);

        await WorkoutProgressionService.revertStartAdjustment('le-bench');

        expect(sets.every((set) => !set.deletedAt)).toBe(true);
        for (const set of sets) {
          expect(set).toMatchObject({ weight: 60, reps: 8, repsInReserve: 1 });
        }
        expect(JSON.parse(sets[0].prescriptionJson)).toMatchObject({
          workingSetCount: 4,
          override: 'plan',
        });
      });

      it('stops easing once the ramp is over, and carries on from the eased loads', async () => {
        useComeback(
          comebackState({
            startedAt: startedAt - 5 * 7 * DAY,
            adaptive: {
              durationWeeks: 4,
              outcomes: [1, 2, 3, 4].map((calendarWeek) => ({
                calendarWeek,
                goal: 'workouts' as const,
                done: 2,
                target: 2,
              })),
            },
          })
        );
        const sets = four();
        installComebackHistory({
          sets,
          preBreakSets: preBreak(100),
          comebackSets: preBreak(85).map((set) => ({ ...set, repsInReserve: 2 })),
        });

        await WorkoutProgressionService.applyStartProgression('wl-1');

        expect(sets.every((set) => !set.deletedAt)).toBe(true);
        expect(sets[0].weight).toBeGreaterThanOrEqual(85);
        expect(sets[0].weight).toBeLessThan(100);
        expect(JSON.parse(sets[0].adjustmentJson ?? 'null')?.source).toBeUndefined();
      });

      it('never eases workouts on the nutrition-only track', async () => {
        useComeback(comebackState({ track: 'nutrition' }));
        const sets = four();
        installComebackHistory({ sets, preBreakSets: preBreak(100) });

        await WorkoutProgressionService.applyStartProgression('wl-1');

        expect(sets.every((set) => !set.deletedAt)).toBe(true);
        expect(sets.every((set) => !set.adjustmentJson?.includes('comeback'))).toBe(true);
      });

      it('eases an exercise added or swapped in mid-session', async () => {
        useComeback(comebackState());
        installComebackHistory({ sets: four(), preBreakSets: preBreak(100) });

        const projection = await WorkoutProgressionService.projectAdHocExercise(bench as any);

        expect(projection!.sets.map((set) => set.weight)).toEqual([80, 80]);
      });

      it('hides the "next time" targets while the ramp runs, because the session will not follow them', async () => {
        useComeback(comebackState());
        installComebackHistory({ sets: four(), preBreakSets: preBreak(100) });

        expect(await WorkoutProgressionService.projectTemplate('tpl-1')).toEqual([]);
      });
    });
  });
});
