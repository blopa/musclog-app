import { type Model, Q } from '@nozbe/watermelondb';
import { addDays } from 'date-fns';

import { SETTINGS } from '@/constants/settingDefinitions';
import type { Units } from '@/constants/settings';
import { tracksWorkouts } from '@/constants/trackingFocus';
import { commitPrepared } from '@/database/commitPrepared';
import { database } from '@/database/database-instance';
import type Exercise from '@/database/models/Exercise';
import type WorkoutLog from '@/database/models/WorkoutLog';
import type WorkoutLogExercise from '@/database/models/WorkoutLogExercise';
import type WorkoutLogSet from '@/database/models/WorkoutLogSet';
import type WorkoutTemplateExercise from '@/database/models/WorkoutTemplateExercise';
import type WorkoutTemplateSet from '@/database/models/WorkoutTemplateSet';
import { prepareSoftDelete } from '@/database/prepareSoftDelete';
import { fetchByIds, fetchMapByIds } from '@/database/queryByIds';
import { TrainingWeekRepository } from '@/database/repositories/TrainingWeekRepository';
import { ComebackProgressService } from '@/database/services/ComebackProgressService';
import { localDayStartMs } from '@/utils/calendarDate';
import {
  comebackDuration,
  comebackPhase,
  comebackWeek,
  currentWorkoutRamp,
  outcomeAdvances,
  type WorkoutRamp,
  workoutRamp,
} from '@/utils/comeback/comebackProgram';
import { isComebackPaused, recentHardComebackReview } from '@/utils/comeback/comebackSupport';
import { type GymSnapshot, isBarLoadedEquipment } from '@/utils/gym';
import { loadStepFor } from '@/utils/loadIncrement';
import { platesPerSide } from '@/utils/plateCalculator';
import {
  type ExerciseRecommendation,
  progressesLoad,
  projectExerciseProgression,
} from '@/utils/progressionProjection';
import {
  carriedSessionState,
  counterpartAt,
  type HistorySession,
  type HistorySet,
} from '@/utils/progressionRules';
import {
  parseProgressionRule,
  parseSessionProgressionState,
  PROGRESSION_HISTORY_SESSIONS,
  type ProgressionRule,
  type ProgressionSessionState,
  serializeSessionProgression,
} from '@/utils/progressionRuleSchema';
import { progressionRules } from '@/utils/rules/progression';
import {
  parseStartAdjustment,
  revertTargetFor,
  serializeStartAdjustment,
} from '@/utils/setAdjustment';
import { parseSetPrescription, serializeSetPrescription } from '@/utils/setPrescription';
import {
  applyWeekOverride,
  type ComebackPerformance,
  planComebackOverride,
  planWeekOverride,
  resolveStartOverride,
  type WeekOverrideKind,
  type WeekOverridePlan,
  type WeekOverrideSet,
} from '@/utils/trainingWeekOverride';
import {
  isPerformedWorkoutSet,
  isPlannedWorkoutSet,
  isWarmupSet,
} from '@/utils/workoutSetCompletion';

import { ExerciseUserSettingsService } from './ExerciseUserSettingsService';
import { GymService } from './GymService';
import { SettingsService } from './SettingsService';

const HISTORY_CANDIDATE_WINDOW = PROGRESSION_HISTORY_SESSIONS * 4;

export type TemplateRecommendation = ExerciseRecommendation & {
  templateExerciseId: string;
  exercise: Exercise;
};

type ProgressionContext = {
  automatic: boolean;
  mode: Awaited<ReturnType<typeof SettingsService.getProgressionMode>>;
  gym: GymSnapshot | null;
  lighterWindows: readonly { from: number; until: number }[];
  unitsFor: (exerciseId: string) => Units;
  repCeilingFor: (exercise: Exercise) => number;
  comeback: {
    ramp: WorkoutRamp | null;
    baseBefore: number | null;
    startedAt: number | null;
    adaptive: boolean;
    hold: boolean;
    recoverySince: number | null;
  };
};

type ComebackSets = {
  base: readonly HistorySet[];
  earlier: readonly HistorySet[];
  previous: HistorySession | undefined;
  toleratedSets?: number | null;
};

type ExerciseStartPlan = WeekOverridePlan & {
  state: ProgressionSessionState | null;
  recommendation: ExerciseRecommendation;
};

function padShortSession(session: HistorySession, count: number): HistorySet[] {
  const last = session.sets.at(-1);
  if (!session.short || !last) {
    return session.sets;
  }

  return Array.from(
    { length: Math.max(count, session.sets.length) },
    (_, index) => session.sets[index] ?? { ...last, prescribedIndex: index }
  );
}

export class WorkoutProgressionService {
  static async projectAdHocExercise(exercise: Exercise): Promise<ExerciseRecommendation | null> {
    const [context, week] = await Promise.all([
      this.context(),
      progressesLoad(exercise.mechanicType) ? TrainingWeekRepository.activeTrainingWeek() : null,
    ]);
    const history = await this.history(exercise.id, undefined, undefined, context.lighterWindows);
    if (!history[0]?.sets.length) {
      return null;
    }

    const comeback = await this.comebackSets(context, history, (before) =>
      this.history(exercise.id, undefined, undefined, context.lighterWindows, before)
    );

    return this.planExercise({
      exercise,
      planned: padShortSession(
        history[0],
        history.find((session) => !session.short)?.sets.length ?? 0
      ).map((set, index) => ({
        id: String(index),
        weight: set.weightKg,
        reps: set.reps,
      })),
      history,
      rule: null,
      context,
      week: week?.decision ?? null,
      comeback,
      plannedFromHistory: true,
    }).recommendation;
  }

  static async projectTemplate(templateId: string): Promise<TemplateRecommendation[]> {
    const rows = await database
      .get<WorkoutTemplateExercise>('workout_template_exercises')
      .query(
        Q.where('template_id', templateId),
        Q.where('deleted_at', Q.eq(null)),
        Q.sortBy('exercise_order', Q.asc)
      )
      .fetch();
    const sets = await fetchByIds<WorkoutTemplateSet>(
      'workout_template_sets',
      'template_exercise_id',
      rows.map((row) => row.id),
      Q.where('deleted_at', Q.eq(null))
    );
    const context = await this.context();
    if (context.comeback.ramp) {
      return [];
    }

    const exercises = await fetchMapByIds<Exercise>(
      'exercises',
      'id',
      rows.map((row) => row.exerciseId)
    );
    return (
      await Promise.all(
        rows.map(async (row) => {
          const exercise = exercises.get(row.exerciseId);
          if (!exercise) {
            return null;
          }

          const rule = parseProgressionRule(row.progressionJson);
          const history = await this.history(
            row.exerciseId,
            undefined,
            rule ? row.id : undefined,
            context.lighterWindows
          );
          const planned = sets
            .filter((set) => set.templateExerciseId === row.id && !isWarmupSet(set))
            .sort((a, b) => a.setOrder - b.setOrder)
            .map((set) => ({ id: set.id, weight: set.targetWeight, reps: set.targetReps }));
          const step = loadStepFor(
            exercise.equipmentType,
            context.gym,
            context.unitsFor(exercise.id)
          );
          const projection = projectExerciseProgression({
            ...this.projectionInput(exercise, context, step),
            planned,
            history,
            rule,
          });
          if (
            context.gym &&
            isBarLoadedEquipment(exercise.equipmentType) &&
            projection.sets.some((set) => {
              const load = platesPerSide(set.weight, context.gym!);
              return load.belowBar || load.remainderKg > 0.05;
            })
          ) {
            projection.status = 'attention';
          }

          return { ...projection, templateExerciseId: row.id, exercise };
        })
      )
    ).filter((row): row is TemplateRecommendation => row !== null);
  }

  private static async context(): Promise<ProgressionContext> {
    const [autonomy, mode, gym, lighterWindows, comebackState] = await Promise.all([
      SettingsService.get(SETTINGS.workoutAutonomy),
      SettingsService.getProgressionMode(),
      GymService.getActiveGym().catch(() => null),
      TrainingWeekRepository.lighterWeekWindows(),
      ComebackProgressService.reconcile(),
    ]);
    const { unitsFor, repCeilingFor } = await ExerciseUserSettingsService.getResolvers(gym);
    const now = Date.now();
    const paused = isComebackPaused(comebackState);
    const programWeek = comebackWeek(comebackState, now);
    const hardWeekStart = recentHardComebackReview(comebackState, now);
    const phase = comebackPhase(comebackState, now);
    const finishingRecovery =
      hardWeekStart !== null &&
      (phase === 'graduated' || comebackState.support?.maintenanceAt !== undefined);
    const duration = comebackDuration(comebackState);
    const activeRamp = () => {
      if (paused && programWeek !== null) {
        return workoutRamp(comebackState.answers, programWeek, duration);
      }

      return finishingRecovery
        ? workoutRamp(comebackState.answers, duration, duration)
        : currentWorkoutRamp(comebackState, localDayStartMs(new Date(now)));
    };

    const ramp = tracksWorkouts(comebackState.track) ? activeRamp() : null;
    const latest = comebackState.adaptive?.outcomes.at(-1);
    const lighterWeekStart = lighterWindows
      .filter((window) => window.from <= now && now < window.until)
      .reduce<number | null>(
        (latestStart, window) =>
          latestStart === null ? window.from : Math.max(latestStart, window.from),
        null
      );
    const lastPause = comebackState.support?.pauses.at(-1);
    const resumedRecently =
      lastPause?.until != null &&
      now < addDays(new Date(lastPause.until), progressionRules.comeback.recoveryDays).getTime();
    const resumedAt = resumedRecently ? lastPause?.until : null;
    const recoveryDates = [
      hardWeekStart,
      lighterWeekStart,
      paused ? lastPause?.from : resumedAt,
    ].filter((at): at is number => at != null);
    const recoverySince = recoveryDates.length ? Math.max(...recoveryDates) : null;
    return {
      automatic: autonomy === 'suggest',
      mode,
      gym,
      lighterWindows: ramp && comebackState.adaptive ? [] : lighterWindows,
      unitsFor,
      repCeilingFor,
      comeback: {
        ramp,
        baseBefore: comebackState.baseBefore,
        startedAt: comebackState.startedAt,
        adaptive: !!comebackState.adaptive,
        hold:
          paused ||
          resumedRecently ||
          hardWeekStart !== null ||
          (!!latest && !outcomeAdvances(latest)),
        recoverySince,
      },
    };
  }

  private static async comebackSets(
    context: ProgressionContext,
    history: readonly HistorySession[],
    read: (before: number) => Promise<HistorySession[]>
  ): Promise<ComebackSets | null> {
    const { ramp, baseBefore, startedAt } = context.comeback;
    if (!ramp) {
      return null;
    }

    const base = baseBefore === null ? [] : ((await read(baseBefore))[0]?.sets ?? []);
    const duringComeback = (session: HistorySession) =>
      startedAt !== null && (session.completedAt ?? 0) >= startedAt;
    const previous = history[0] && duringComeback(history[0]) ? history[0] : undefined;
    const full = history.find((session) => !session.short && duringComeback(session));

    return {
      base,
      earlier: previous?.sets ?? [],
      previous,
      ...(previous?.short ? { toleratedSets: full?.sets.length ?? null } : {}),
    };
  }

  static async applyStartProgression(workoutLogId: string): Promise<number> {
    const logExercises = await this.liveLogExercises(workoutLogId);
    const rules = logExercises.map((row) => parseProgressionRule(row.progressionJson));
    const [context, week] = await Promise.all([
      this.context(),
      TrainingWeekRepository.activeTrainingWeek(),
    ]);
    const hasRule = rules.some((rule) => rule != null);
    const ramp = context.comeback.ramp;
    if (!context.automatic && !hasRule && !week && !ramp) {
      return 0;
    }

    const histories = await Promise.all(
      logExercises.map((row, index) =>
        this.history(
          row.exerciseId,
          workoutLogId,
          rules[index] ? row.templateExerciseId : undefined,
          context.lighterWindows
        )
      )
    );
    if (!hasRule && !week && !ramp && !histories.some((history) => history.length)) {
      return 0;
    }

    const comebackSets = await Promise.all(
      logExercises.map((row, index) =>
        this.comebackSets(context, histories[index], (before) =>
          this.history(
            row.exerciseId,
            workoutLogId,
            rules[index] ? row.templateExerciseId : undefined,
            context.lighterWindows,
            before
          )
        )
      )
    );

    const exercises = await fetchMapByIds<Exercise>(
      'exercises',
      'id',
      logExercises.map((row) => row.exerciseId)
    );
    return database.write(async () => {
      const sets = await fetchByIds<WorkoutLogSet>(
        'workout_log_sets',
        'log_exercise_id',
        logExercises.map((row) => row.id),
        Q.where('deleted_at', Q.eq(null))
      );
      if (
        sets.some(
          (set) =>
            !isPlannedWorkoutSet(set) ||
            set.adjustmentJson ||
            parseSetPrescription(set.prescriptionJson)?.established
        )
      ) {
        return 0;
      }

      const operations: Model[] = [];
      let changed = 0;
      await commitPrepared(database, [...sets, ...logExercises], () => {
        const now = Date.now();
        for (const [index, row] of logExercises.entries()) {
          const exercise = exercises.get(row.exerciseId);
          if (!exercise || !progressesLoad(exercise.mechanicType)) {
            continue;
          }

          const planned = sets
            .filter((set) => set.logExerciseId === row.id && !isWarmupSet(set))
            .sort((a, b) => a.setOrder - b.setOrder);
          const rule = rules[index];
          const history = histories[index];
          const plan = this.planExercise({
            exercise,
            planned: planned.map((set) => ({ id: set.id, weight: set.weight, reps: set.reps })),
            history,
            rule,
            context,
            week: week?.decision ?? null,
            comeback: comebackSets[index],
          });
          const changes = new Map(plan.changes.map((change) => [change.setId, change]));
          const dropped = new Set(plan.dropSetIds);
          const lastSets = history[0]?.sets ?? [];
          for (const [setIndex, set] of planned.entries()) {
            if (dropped.has(set.id)) {
              operations.push(prepareSoftDelete(set, now));
              changed += 1;
              continue;
            }

            const change = changes.get(set.id);
            const original = { weightKg: set.weight, reps: set.reps };
            const originalRir = set.repsInReserve;
            operations.push(
              set.prepareUpdate((record) => {
                record.prescriptionJson = serializeSetPrescription({
                  established: true,
                  workingSetCount: plan.workingSetCount,
                  plan: original,
                  ...(change?.repsInReserve != null ? { planRepsInReserve: originalRir } : {}),
                  ...(plan.dropSetIds.length ? { droppedSetIds: plan.dropSetIds } : {}),
                  recommendation: change?.adjustment?.now ?? original,
                  explanation: change?.adjustment ?? undefined,
                  previous: counterpartAt(lastSets, setIndex),
                });
                if (change) {
                  record.weight = change.weightKg;
                  record.reps = change.reps;
                  if (change.repsInReserve != null) {
                    record.repsInReserve = change.repsInReserve;
                  }

                  record.adjustmentJson = change.adjustment
                    ? serializeStartAdjustment(change.adjustment)
                    : undefined;
                }

                record.updatedAt = now;
              })
            );
            if (change?.adjustment) {
              changed += 1;
            }
          }

          if (rule && plan.state) {
            operations.push(
              row.prepareUpdate((record) => {
                record.progressionJson = serializeSessionProgression(rule, plan.state);
                record.updatedAt = now;
              })
            );
          }
        }

        return operations;
      });
      return changed;
    });
  }

  private static planExercise({
    exercise,
    planned,
    history,
    rule,
    context,
    week,
    comeback = null,
    plannedFromHistory = false,
  }: {
    exercise: Exercise;
    planned: WeekOverrideSet[];
    history: HistorySession[];
    rule: ProgressionRule | null;
    context: ProgressionContext;
    week: WeekOverrideKind | null;
    comeback?: ComebackSets | null;
    plannedFromHistory?: boolean;
  }): ExerciseStartPlan {
    const step = loadStepFor(exercise.equipmentType, context.gym, context.unitsFor(exercise.id));
    const projection = projectExerciseProgression({
      ...this.projectionInput(exercise, context, step),
      planned,
      history,
      rule,
      plannedFromHistory,
    });
    const override = resolveStartOverride({
      comeback: comeback ? context.comeback.ramp : null,
      week,
    });
    if (!override) {
      return {
        changes: projection.changes,
        dropSetIds: [],
        workingSetCount: planned.length,
        state: rule ? projection.state : null,
        recommendation: projection,
      };
    }

    const recoverySince = context.comeback.recoverySince;
    const performance: ComebackPerformance | undefined =
      context.comeback.adaptive && comeback
        ? {
            allPrescribedSetsPerformed: comeback.previous?.allPrescribedSetsPerformed ?? false,
            hold: context.comeback.hold || week === 'repeat',
            recovery: recoverySince !== null,
            deloadForRecovery:
              recoverySince !== null && (comeback.previous?.completedAt ?? 0) < recoverySince,
            toleratedSets: comeback.toleratedSets,
            ...(exercise.equipmentType === 'bodyweight'
              ? { bodyweightRepCeiling: context.repCeilingFor(exercise) }
              : {}),
          }
        : undefined;
    const overridePlan =
      override.kind === 'comeback' && comeback
        ? planComebackOverride({
            ramp: override.ramp,
            planned,
            base: comeback.base,
            earlier: comeback.earlier,
            step,
            performance,
          })
        : planWeekOverride({
            kind: override.kind === 'comeback' ? 'lighter' : override.kind,
            planned,
            last: history[0] ? padShortSession(history[0], planned.length) : [],
            step,
          });
    return {
      ...overridePlan,
      state: carriedSessionState(rule, history[0]),
      recommendation: {
        ...projection,
        sets: applyWeekOverride(planned, overridePlan),
        changes: [],
        state: null,
      },
    };
  }

  private static projectionInput(
    exercise: Exercise,
    context: ProgressionContext,
    step: ReturnType<typeof loadStepFor>
  ) {
    const isBodyweight = exercise.equipmentType === 'bodyweight';
    return {
      step,
      automatic: context.automatic,
      progressionMode: context.mode,
      isCompound: exercise.mechanicType === 'compound',
      isBodyweight,
      bodyweightRepCeiling: isBodyweight ? context.repCeilingFor(exercise) : undefined,
      mechanicType: exercise.mechanicType,
    };
  }

  static async revertStartAdjustment(logExerciseId: string): Promise<number> {
    return database.write(async () => {
      const rows = await database
        .get<WorkoutLogSet>('workout_log_sets')
        .query(Q.where('log_exercise_id', logExerciseId))
        .fetch();
      const sets = rows.filter((set) => !set.deletedAt);
      const droppedIds = new Set(
        sets.flatMap((set) => parseSetPrescription(set.prescriptionJson)?.droppedSetIds ?? [])
      );
      const dropped = rows.filter(
        (set) => !!set.deletedAt && droppedIds.has(set.id) && isPlannedWorkoutSet(set)
      );
      const operations: Model[] = [];
      await commitPrepared(database, [...sets, ...dropped], () => {
        const now = Date.now();
        for (const set of sets) {
          if (!isPlannedWorkoutSet(set)) {
            continue;
          }

          const prescription = parseSetPrescription(set.prescriptionJson);
          const adjustment = parseStartAdjustment(set.adjustmentJson);
          if (!prescription && !adjustment) {
            continue;
          }

          const target = prescription?.plan ?? revertTargetFor(adjustment!);
          const { planRepsInReserve, droppedSetIds, ...rest } = prescription ?? {
            plan: adjustment!.plan,
            recommendation: adjustment!.now,
            explanation: adjustment!,
          };
          operations.push(
            set.prepareUpdate((record) => {
              record.weight = target.weightKg;
              record.reps = target.reps;
              if (planRepsInReserve != null) {
                record.repsInReserve = planRepsInReserve;
              }

              record.adjustmentJson = undefined;
              record.prescriptionJson = serializeSetPrescription({
                ...rest,
                ...(droppedSetIds?.length && rest.workingSetCount
                  ? { workingSetCount: rest.workingSetCount + droppedSetIds.length }
                  : {}),
                established: true,
                override: 'plan',
              });
              record.updatedAt = now;
            })
          );
        }

        for (const set of dropped) {
          operations.push(
            set.prepareUpdate((record) => {
              record.deletedAt = undefined;
              record.updatedAt = now;
            })
          );
        }

        return operations;
      });
      return operations.length;
    });
  }

  private static liveLogExercises(id: string): Promise<WorkoutLogExercise[]> {
    return database
      .get<WorkoutLogExercise>('workout_log_exercises')
      .query(Q.where('workout_log_id', id), Q.where('deleted_at', Q.eq(null)))
      .fetch();
  }

  private static async history(
    exerciseId: string,
    excludeId?: string,
    templateExerciseId?: string,
    excludeWindows: readonly { from: number; until: number }[] = [],
    before?: number
  ): Promise<HistorySession[]> {
    const candidates = await database
      .get<WorkoutLogExercise>('workout_log_exercises')
      .query(
        Q.where('exercise_id', exerciseId),
        Q.where('deleted_at', Q.eq(null)),
        ...(excludeId ? [Q.where('workout_log_id', Q.notEq(excludeId))] : []),
        ...(templateExerciseId ? [Q.where('template_exercise_id', templateExerciseId)] : []),
        Q.on('workout_logs', [
          Q.where('completed_at', Q.notEq(null)),
          Q.where('deleted_at', Q.eq(null)),
          ...(before === undefined ? [] : [Q.where('completed_at', Q.lt(before))]),
        ]),
        Q.sortBy('created_at', Q.desc),
        Q.take(HISTORY_CANDIDATE_WINDOW)
      )
      .fetch();
    // "Last session" means the last workout, not the last row written: an exercise added to an old
    // workout afterwards (the past-workout editor) has a fresh `created_at`, and a join cannot be
    // sorted on in SQL, so the window is read wider and ordered by the parent's completion time.
    const logs = await fetchMapByIds<WorkoutLog>(
      'workout_logs',
      'id',
      candidates.map((row) => row.workoutLogId)
    );
    const happenedAt = (row: WorkoutLogExercise) =>
      logs.get(row.workoutLogId)?.completedAt ?? row.createdAt ?? 0;
    const inLighterWeek = (row: WorkoutLogExercise) => {
      const at = happenedAt(row);
      return excludeWindows.some((window) => at >= window.from && at < window.until);
    };

    const recent = candidates
      .filter((row) => !inLighterWeek(row))
      .sort((a, b) => happenedAt(b) - happenedAt(a))
      .slice(0, PROGRESSION_HISTORY_SESSIONS);
    const allSets = await fetchByIds<WorkoutLogSet>(
      'workout_log_sets',
      'log_exercise_id',
      recent.map((row) => row.id),
      Q.where('deleted_at', Q.eq(null))
    );
    const sessions = recent.map((row) => {
      const working = allSets
        .filter(
          (set) =>
            set.logExerciseId === row.id &&
            !isWarmupSet(set) &&
            (isPerformedWorkoutSet(set) || !parseSetPrescription(set.prescriptionJson)?.extra)
        )
        .sort((a, b) => a.setOrder - b.setOrder);
      return {
        completedAt: happenedAt(row),
        short: !!logs.get(row.workoutLogId)?.sessionVariant,
        sets: working.filter(isPerformedWorkoutSet).map((set) => {
          const prescription = parseSetPrescription(set.prescriptionJson);
          const prescribedReps =
            prescription?.override === 'plan'
              ? prescription.plan.reps
              : prescription?.recommendation.reps;
          return {
            weightKg: set.weight,
            reps: set.reps,
            repsInReserve: set.repsInReserve,
            rirRecorded: set.rirRecorded,
            prescribedIndex: working.indexOf(set),
            ...(prescribedReps === undefined ? {} : { prescribedReps }),
          };
        }),
        allPrescribedSetsPerformed:
          working.length > 0 &&
          working.every(isPerformedWorkoutSet) &&
          working.length >=
            Math.max(
              ...working.map(
                (set) =>
                  parseSetPrescription(set.prescriptionJson)?.workingSetCount ?? working.length
              )
            ),
        rule: parseProgressionRule(row.progressionJson),
        state: parseSessionProgressionState(row.progressionJson),
      };
    });
    return sessions.filter((session) => session.sets.length > 0);
  }
}
