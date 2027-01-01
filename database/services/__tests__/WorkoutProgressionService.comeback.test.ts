import {
  bench,
  collection,
  installProgressionDefaults,
  mockDatabase,
  planned,
  resetProgressionDatabase,
} from './workoutProgressionHarness';
import { settingsGetMock } from './settingsGetMock';
import { SettingsService } from '@/database/services/SettingsService';
import { WorkoutProgressionService } from '@/database/services/WorkoutProgressionService';

describe('WorkoutProgressionService', () => {
  beforeEach(() => {
    resetProgressionDatabase();
  });

  describe('start-of-workout progression', () => {
    beforeEach(() => {
      installProgressionDefaults();
    });
    afterEach(() => jest.restoreAllMocks());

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
        support: { pauses: [] },
        ...patch,
      });
      const useComeback = (state: ReturnType<typeof comebackState>, autonomy = 'suggest') =>
        jest.spyOn(SettingsService, 'get').mockImplementation(
          settingsGetMock({
            progressionMode: 'weight_first',
            units: 'metric',
            workoutAutonomy: autonomy as any,
            comebackState: state,
          })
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
