import { Model, Q, Query } from '@nozbe/watermelondb';
import { children, field, json, writer } from '@nozbe/watermelondb/decorators';

import { DEFAULT_WORKOUT_TYPE } from '@/constants/workoutTypes';
import { type ShortSession, ShortSessionUnavailableError } from '@/utils/shortSession';
import { getCurrentTimezone } from '@/utils/timezone';
import { resolveWorkoutLogPlanId } from '@/utils/workoutScheduleOwnership';
import { isWarmupSet } from '@/utils/workoutSetCompletion';

import Exercise from './Exercise';
import Schedule from './Schedule';
import { sanitizeWeekDaysJson } from './weekDaysJson';
import WorkoutLog from './WorkoutLog';
import WorkoutLogExercise from './WorkoutLogExercise';
import WorkoutLogSet from './WorkoutLogSet';
import type WorkoutPlan from './WorkoutPlan';
import WorkoutPlanTemplate from './WorkoutPlanTemplate';
import WorkoutTemplateExercise from './WorkoutTemplateExercise';
import WorkoutTemplateSet from './WorkoutTemplateSet';

export default class WorkoutTemplate extends Model {
  static table = 'workout_templates';

  static associations = {
    workout_template_exercises: { type: 'has_many' as const, foreignKey: 'template_id' },
    schedules: { type: 'has_many' as const, foreignKey: 'template_id' },
    workout_logs: { type: 'has_many' as const, foreignKey: 'template_id' },
    workout_plan_templates: { type: 'has_many' as const, foreignKey: 'template_id' },
  };

  @field('name') declare name: string;
  @field('description') description?: string;
  @field('workout_insights_type') workoutInsightsType?: string;
  @field('icon') icon?: string;
  @field('type') type?: string;
  @json('week_days_json', sanitizeWeekDaysJson) weekDaysJson?: number[];
  @field('is_archived') declare isArchived: boolean;
  @field('created_at') declare createdAt: number;
  @field('updated_at') declare updatedAt: number;
  @field('deleted_at') deletedAt?: number;

  @children('workout_template_exercises') declare templateExercises: Query<WorkoutTemplateExercise>;
  @children('schedules') declare schedules: Query<Schedule>;
  @children('workout_logs') declare workoutLogs: Query<WorkoutLog>;
  @children('workout_plan_templates') declare planMemberships: Query<WorkoutPlanTemplate>;

  @writer
  async startWorkout(planId?: string, short?: ShortSession): Promise<WorkoutLog> {
    const templateExercises = (await this.templateExercises?.fetch()) ?? [];
    const activeTemplateExercises = templateExercises.filter(
      (te: WorkoutTemplateExercise) => !te.deletedAt
    );
    const exerciseIds = [...new Set(activeTemplateExercises.map((te) => te.exerciseId))].filter(
      Boolean
    );
    const liveExerciseIds = new Set<string>();
    const liveExercisesById = new Map<string, Exercise>();
    if (exerciseIds.length > 0) {
      const CHUNK_SIZE = 300;
      const exercisesCollection = this.collections.get<Exercise>('exercises');
      for (let index = 0; index < exerciseIds.length; index += CHUNK_SIZE) {
        const chunk = exerciseIds.slice(index, index + CHUNK_SIZE);
        const liveExercises = await exercisesCollection
          .query(Q.where('id', Q.oneOf(chunk)), Q.where('deleted_at', Q.eq(null)))
          .fetch();
        for (const exercise of liveExercises) {
          liveExerciseIds.add(exercise.id);
          liveExercisesById.set(exercise.id, exercise);
        }
      }
    }

    let validTemplateExercises = activeTemplateExercises.filter((te) =>
      liveExerciseIds.has(te.exerciseId)
    );

    const readTemplateSets = async () => {
      const ids = validTemplateExercises.map((te) => te.id);
      return ids.length > 0
        ? this.collections
            .get<WorkoutTemplateSet>('workout_template_sets')
            .query(Q.where('template_exercise_id', Q.oneOf(ids)), Q.where('deleted_at', Q.eq(null)))
            .fetch()
        : [];
    };

    let shortSets: WorkoutTemplateSet[] | undefined;
    if (short) {
      const sets = await readTemplateSets();
      const candidates = validTemplateExercises.flatMap((row) => {
        const exercise = liveExercisesById.get(row.exerciseId);
        return exercise
          ? [
              {
                id: row.id,
                exerciseId: row.exerciseId,
                exerciseOrder: row.exerciseOrder,
                mechanicType: exercise.mechanicType,
                muscleGroup: exercise.muscleGroup,
              },
            ]
          : [];
      });
      const selection = short.select(candidates, sets);
      const selectedExercises = new Set(selection.exerciseIds);
      const selectedSets = new Set(selection.setIds);
      validTemplateExercises = validTemplateExercises.filter((row) =>
        selectedExercises.has(row.id)
      );
      shortSets = sets.filter((set) => selectedSets.has(set.id));
      if (!validTemplateExercises.length || !shortSets.length) {
        throw new ShortSessionUnavailableError();
      }
    }

    const now = Date.now();
    const memberships = planId ? [] : ((await this.planMemberships?.fetch()) ?? []);
    const candidatePlanIds = planId
      ? [planId]
      : [
          ...new Set(
            memberships
              .filter((membership) => !membership.deletedAt)
              .map((membership) => membership.planId)
          ),
        ];
    const activePlans = candidatePlanIds.length
      ? await this.collections
          .get<WorkoutPlan>('workout_plans')
          .query(
            Q.where('id', Q.oneOf(candidatePlanIds)),
            Q.or(Q.where('is_archived', Q.eq(false)), Q.where('is_archived', Q.eq(null))),
            Q.where('deleted_at', Q.eq(null))
          )
          .fetch()
      : [];
    const activePlanIds = new Set(activePlans.map((plan) => plan.id));
    const resolvedPlanId = resolveWorkoutLogPlanId(
      planId && activePlanIds.has(planId) ? planId : undefined,
      memberships.filter((membership) => activePlanIds.has(membership.planId))
    );

    const workoutLogsCollection = this.collections.get<WorkoutLog>('workout_logs');
    const workoutLog = await workoutLogsCollection.create((log) => {
      log.workoutName = short?.name ?? this.name;
      log.sessionVariant = short?.variant;

      log.templateId = this.id;
      log.planId = resolvedPlanId;
      log.type = this.type ?? DEFAULT_WORKOUT_TYPE;
      log.icon = this.icon ?? undefined;
      log.startedAt = now;
      log.timezone = getCurrentTimezone();
      log.exhaustionLevel = undefined;
      log.workoutScore = undefined;
      log.createdAt = now;
      log.updatedAt = now;
    });

    const logExercisesCollection =
      this.collections.get<WorkoutLogExercise>('workout_log_exercises');
    const logSetsCollection = this.collections.get<WorkoutLogSet>('workout_log_sets');

    const preparedLogExercises: WorkoutLogExercise[] = [];
    const preparedLogSets: WorkoutLogSet[] = [];

    const templateExerciseToLogExercise = new Map<string, WorkoutLogExercise>();

    for (const templateExercise of validTemplateExercises) {
      const logExercise = logExercisesCollection.prepareCreate((le) => {
        le.workoutLogId = workoutLog.id;
        le.exerciseId = templateExercise.exerciseId;
        le.templateExerciseId = templateExercise.id;
        le.notes = templateExercise.notes;
        le.exerciseOrder = templateExercise.exerciseOrder;
        le.groupId = short ? undefined : templateExercise.groupId;
        le.progressionJson = templateExercise.progressionJson;
        le.createdAt = now;
        le.updatedAt = now;
      });
      preparedLogExercises.push(logExercise);
      templateExerciseToLogExercise.set(templateExercise.id, logExercise);
    }

    const templateSets = shortSets ?? (await readTemplateSets());

    for (const templateSet of templateSets) {
      const logExercise = templateExerciseToLogExercise.get(templateSet.templateExerciseId);
      if (!logExercise) {
        continue;
      }

      const logSet = logSetsCollection.prepareCreate((ls) => {
        ls.logExerciseId = logExercise.id;
        ls.reps = templateSet.targetReps;
        ls.weight = templateSet.targetWeight;
        ls.partials = 0;
        ls.restTimeAfter = templateSet.restTimeAfter ?? 0;
        ls.repsInReserve = 0;
        ls.rirRecorded = false;
        ls.difficultyLevel = undefined;
        ls.completionStatus = 'planned';
        ls.setType =
          short && !isWarmupSet(templateSet) ? 'normal' : (templateSet.setType ?? 'normal');
        ls.setOrder = templateSet.setOrder;
        ls.createdAt = now;
        ls.updatedAt = now;
      });
      preparedLogSets.push(logSet);
    }

    await this.collection.database.batch(...preparedLogExercises, ...preparedLogSets);

    return workoutLog;
  }

  @writer
  async markAsDeleted(): Promise<void> {
    const now = Date.now();
    await this.update((template) => {
      template.deletedAt = now;
      template.updatedAt = now;
    });
  }

  @writer
  async archive(): Promise<void> {
    const now = Date.now();
    await this.update((template) => {
      template.isArchived = true;
      template.updatedAt = now;
    });
  }

  @writer
  async unarchive(): Promise<void> {
    const now = Date.now();
    await this.update((template) => {
      template.isArchived = false;
      template.updatedAt = now;
    });
  }
}
