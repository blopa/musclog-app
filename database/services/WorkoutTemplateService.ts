import { type Model, Q } from '@nozbe/watermelondb';
import convert from 'convert';
import { Dumbbell, type LucideIcon, User } from 'lucide-react-native';
import type { ComponentType } from 'react';

import { REPAIR_DESCRIPTORS } from '@/constants/database';
import type { Units } from '@/constants/settings';
import { DEFAULT_WORKOUT_TYPE } from '@/constants/workoutTypes';
import type { RawWorkoutTemplate, RawWorkoutTemplateExercise } from '@/data/workoutTemplates';
import { clearStalePending, commitPrepared, getLastCommitFailure } from '@/database/commitPrepared';
import { database } from '@/database/database-instance';
import Exercise from '@/database/models/Exercise';
import Schedule from '@/database/models/Schedule';
import WorkoutLog from '@/database/models/WorkoutLog';
import type WorkoutPlan from '@/database/models/WorkoutPlan';
import WorkoutTemplate from '@/database/models/WorkoutTemplate';
import WorkoutTemplateExercise from '@/database/models/WorkoutTemplateExercise';
import WorkoutTemplateSet from '@/database/models/WorkoutTemplateSet';
import { prepareRestoreFromSoftDelete, prepareSoftDelete } from '@/database/prepareSoftDelete';
import { fetchByIds } from '@/database/queryByIds';
import { WorkoutPlanRepository } from '@/database/repositories/WorkoutPlanRepository';
import { WorkoutTemplateRepository } from '@/database/repositories/WorkoutTemplateRepository';
import i18n from '@/lang/lang';
import { getTheme } from '@/theme';
import { buildTemplateShare } from '@/utils/aiWorkoutPlan/templateShare';
import { distributeWeekDays } from '@/utils/comeback/comebackSchedule';
import { appExerciseId } from '@/utils/exerciseImage';
import { handleError } from '@/utils/handleError';
import {
  parseProgressionRule,
  type ProgressionRule,
  serializeProgressionRule,
} from '@/utils/progressionRuleSchema';
import { captureMessage } from '@/utils/sentry';
import { roundWeightForUnits } from '@/utils/unitConversion';
import { indexToDayName, WEEKDAY_NAMES } from '@/utils/weekdays';
import { parseWorkoutInsightsType } from '@/utils/workoutInsightsType';

import { DatabaseRepairService, retryAfterRepair } from './DatabaseRepairService';
import { ExerciseUserSettingsService } from './ExerciseUserSettingsService';
import { GymService } from './GymService';
import { UserMetricService } from './UserMetricService';
import { UserService } from './UserService';
import { type CreateWorkoutPlanData, WorkoutPlanService } from './WorkoutPlanService';
import { WorkoutProgressionService } from './WorkoutProgressionService';

export type ExerciseInWorkout = Pick<Exercise, 'id'> & {
  label: string;
  description: string;
  icon: LucideIcon | ComponentType<{ size: number; color: string }>;
  iconBgColor: string;
  iconColor: string;
  groupId?: string;
  notes?: string;
  sets: number;
  reps: number;
  weight: number;
  isBodyweight: boolean;
  restTimeAfter?: number;
  setType?: string;
  progression?: ProgressionRule | null;
};

export interface SaveTemplateData {
  templateId?: string;
  name: string;
  description?: string;
  workoutInsightsType?: string;
  type?: string;
  icon?: string;
  exercises: ExerciseInWorkout[];
  selectedDays: number[];
  planIds?: string[];
}

export interface PlanTemplateInput {
  template: SaveTemplateData;
  weekDays?: number[];
  position?: number;
}

export class WorkoutTemplateService {
  static async getTemplateWithDetails(templateId: string): Promise<{
    template: WorkoutTemplate;
    templateExercises: WorkoutTemplateExercise[];
    sets: WorkoutTemplateSet[];
    schedule: Schedule[];
  }> {
    return this.getTemplateWithDetailsInternal(templateId);
  }

  private static async getTemplateWithDetailsInternal(
    templateId: string,
    repairAttempted = false
  ): Promise<{
    template: WorkoutTemplate;
    templateExercises: WorkoutTemplateExercise[];
    sets: WorkoutTemplateSet[];
    schedule: Schedule[];
  }> {
    try {
      const template = await database.get<WorkoutTemplate>('workout_templates').find(templateId);

      const templateExercises = await database
        .get<WorkoutTemplateExercise>('workout_template_exercises')
        .query(
          Q.where('template_id', templateId),
          Q.where('deleted_at', Q.eq(null)),
          Q.sortBy('exercise_order', Q.asc)
        )
        .fetch();

      const templateExerciseIds = templateExercises.map((te) => te.id);
      const sets =
        templateExerciseIds.length > 0
          ? await database
              .get<WorkoutTemplateSet>('workout_template_sets')
              .query(
                Q.where('template_exercise_id', Q.oneOf(templateExerciseIds)),
                Q.where('deleted_at', Q.eq(null)),
                Q.sortBy('set_order', Q.asc)
              )
              .fetch()
          : [];

      const schedule = await database
        .get<Schedule>('schedules')
        .query(Q.where('template_id', templateId), Q.where('deleted_at', Q.eq(null)))
        .fetch();

      return { template, templateExercises, sets, schedule };
    } catch (error) {
      if (!repairAttempted) {
        const repaired = await retryAfterRepair(error, REPAIR_DESCRIPTORS.workoutTemplates, () =>
          this.getTemplateWithDetailsInternal(templateId, true)
        );

        if (repaired) {
          return repaired;
        }
      }

      throw error;
    }
  }

  static async getTemplateByName(name: string): Promise<WorkoutTemplate | null> {
    const templates = await database
      .get<WorkoutTemplate>('workout_templates')
      .query(Q.where('name', name), Q.where('deleted_at', Q.eq(null)), Q.take(1))
      .fetch();
    return templates[0] ?? null;
  }

  static async convertTemplateExercisesToUI(
    templateExercises: WorkoutTemplateExercise[],
    sets: WorkoutTemplateSet[]
  ): Promise<ExerciseInWorkout[]> {
    const theme = await getTheme();
    if (templateExercises.length === 0) {
      return [];
    }

    const exerciseIds = [...new Set(templateExercises.map((te) => te.exerciseId))];

    const exercises = await database
      .get<Exercise>('exercises')
      .query(
        Q.where('id', Q.oneOf(exerciseIds.filter((id) => id !== undefined))),
        Q.where('deleted_at', Q.eq(null))
      )
      .fetch();

    const exerciseMap = new Map<string, Exercise>();
    exercises.forEach((ex) => exerciseMap.set(ex.id, ex));

    const setsByTemplateExercise = new Map<string, WorkoutTemplateSet[]>();
    sets.forEach((set) => {
      const teId = set.templateExerciseId;
      if (!setsByTemplateExercise.has(teId)) {
        setsByTemplateExercise.set(teId, []);
      }

      setsByTemplateExercise.get(teId)!.push(set);
    });

    const exercisesInWorkout: ExerciseInWorkout[] = [];

    for (const templateExercise of templateExercises) {
      const exercise = exerciseMap.get(templateExercise.exerciseId);
      if (!exercise) {
        continue;
      }

      const exerciseSets = setsByTemplateExercise.get(templateExercise.id) ?? [];
      const firstSet = exerciseSets[0];
      const setsCount = exerciseSets.length;

      const equipmentType = exercise.equipmentType?.toLowerCase() || '';
      const bodyweightTranslation = i18n.t('exercises.equipmentTypes.bodyweight').toLowerCase();
      const isBodyweight =
        equipmentType.includes('bodyweight') || equipmentType.includes(bodyweightTranslation);

      const Icon = isBodyweight ? User : Dumbbell;
      const iconBgColor = isBodyweight
        ? theme.colors.background.ink5
        : theme.colors.accent.primary10;
      const iconColor = isBodyweight ? theme.colors.text.secondary : theme.colors.accent.primary;

      const description = firstSet
        ? i18n.t('workouts.addExercise.exerciseDescription', {
            sets: setsCount,
            reps: firstSet.targetReps,
          })
        : i18n.t('workouts.browseTemplatesModal.stats.setsQty', { count: setsCount });

      exercisesInWorkout.push({
        id: exercise.id,
        label: exercise.name ?? '',
        description,
        icon: Icon,
        iconBgColor,
        iconColor,
        groupId: templateExercise.groupId,
        notes: templateExercise.notes,
        sets: setsCount || 1,
        reps: firstSet?.targetReps ?? 0,
        weight: firstSet?.targetWeight ?? 0,
        isBodyweight,
        restTimeAfter: firstSet?.restTimeAfter,
        setType: exerciseSets[0]?.setType ?? 'normal',
        progression: parseProgressionRule(templateExercise.progressionJson),
      });
    }

    return exercisesInWorkout;
  }

  static async saveTemplate(data: SaveTemplateData): Promise<WorkoutTemplate> {
    const now = Date.now();

    return database.write(() => this.saveTemplateInWriter(data, now));
  }

  private static prepareTemplateExerciseGraph(
    templateId: string,
    exercises: ExerciseInWorkout[],
    now: number,
    existingExercises: WorkoutTemplateExercise[] = [],
    existingSets: WorkoutTemplateSet[] = []
  ): Model[] {
    const exerciseCollection = database.get<WorkoutTemplateExercise>('workout_template_exercises');
    const setCollection = database.get<WorkoutTemplateSet>('workout_template_sets');
    const records: Model[] = [];
    let setOrder = 0;
    const retained = new Set<string>();

    exercises.forEach((exercise, exerciseIndex) => {
      const existing = existingExercises.find(
        (te) => te.exerciseId === exercise.id && !retained.has(te.id)
      );
      if (existing) {
        retained.add(existing.id);
      }

      const updateExercise = (te: WorkoutTemplateExercise) => {
        te.templateId = templateId;
        te.exerciseId = exercise.id;
        te.notes = exercise.notes;
        te.exerciseOrder = exerciseIndex + 1;
        te.groupId = exercise.groupId;
        const previousRule = parseProgressionRule(existing?.progressionJson);
        const nextRule = exercise.progression;
        const resets =
          previousRule?.type !== nextRule?.type ||
          (previousRule?.type === 'percentage' &&
            nextRule?.type === 'percentage' &&
            previousRule.trainingMaxKg !== nextRule.trainingMaxKg);
        te.progressionJson = serializeProgressionRule(
          nextRule
            ? { ...nextRule, resetAt: nextRule.resetAt ?? (resets ? now : previousRule?.resetAt) }
            : null
        );
        if (!existing) {
          te.createdAt = now;
        }

        te.updatedAt = now;
      };

      const templateExercise = existing
        ? existing.prepareUpdate(updateExercise)
        : exerciseCollection.prepareCreate(updateExercise);
      records.push(templateExercise);

      for (let setNumber = 1; setNumber <= exercise.sets; setNumber++) {
        setOrder++;
        const currentSetOrder = setOrder;
        const oldSet = existingSets
          .filter((s) => s.templateExerciseId === templateExercise.id)
          .sort((a, b) => a.setOrder - b.setOrder)[setNumber - 1];
        const updateSet = (ts: WorkoutTemplateSet) => {
          ts.templateExerciseId = templateExercise.id;
          ts.targetReps = exercise.reps;
          ts.targetWeight = exercise.isBodyweight ? 0 : exercise.weight;
          ts.restTimeAfter = exercise.restTimeAfter ?? 60;
          ts.setOrder = currentSetOrder;
          ts.setType = exercise.setType ?? 'normal';
          if (!oldSet) {
            ts.createdAt = now;
          }

          ts.updatedAt = now;
        };

        records.push(
          oldSet ? oldSet.prepareUpdate(updateSet) : setCollection.prepareCreate(updateSet)
        );
      }
    });

    const touched = new Set(records.map((record) => record.id));
    for (const record of [...existingSets, ...existingExercises]) {
      if (!touched.has(record.id)) {
        records.push(
          record.prepareUpdate((draft) => {
            draft.deletedAt = now;
            draft.updatedAt = now;
          })
        );
      }
    }

    return records;
  }

  private static prepareNewTemplate(
    data: SaveTemplateData,
    now: number
  ): { template: WorkoutTemplate; records: Model[] } {
    const template = database.get<WorkoutTemplate>('workout_templates').prepareCreate((t) => {
      t.name = data.name;
      t.description = data.description || undefined;
      t.workoutInsightsType = parseWorkoutInsightsType(data.workoutInsightsType);
      t.type = data.type ?? DEFAULT_WORKOUT_TYPE;
      t.icon = data.icon ?? undefined;
      t.weekDaysJson = undefined;
      t.isArchived = false;
      t.createdAt = now;
      t.updatedAt = now;
    });

    return {
      template,
      records: [template, ...this.prepareTemplateExerciseGraph(template.id, data.exercises, now)],
    };
  }

  private static prepareSchedules(templateId: string, days: number[], now: number): Model[] {
    const collection = database.get<Schedule>('schedules');
    return days
      .filter((dayIndex) => dayIndex >= 0 && dayIndex < WEEKDAY_NAMES.length)
      .map((dayIndex) =>
        collection.prepareCreate((s) => {
          s.templateId = templateId;
          s.dayOfWeek = indexToDayName(dayIndex);
          s.createdAt = now;
          s.updatedAt = now;
        })
      );
  }

  private static async prepareNewTemplateSave(
    data: SaveTemplateData,
    now: number
  ): Promise<{ template: WorkoutTemplate; records: Model[] }> {
    const created = this.prepareNewTemplate(data, now);
    let activePlanIds: string[] = [];
    let membershipRecords: Model[] = [];

    if (data.planIds?.length) {
      ({ activePlanIds, records: membershipRecords } =
        await WorkoutPlanService.prepareSyncTemplateMemberships(
          created.template.id,
          data.planIds,
          now
        ));
    }

    return {
      template: created.template,
      records: [
        ...created.records,
        ...membershipRecords,
        ...(activePlanIds.length === 0
          ? this.prepareSchedules(created.template.id, data.selectedDays, now)
          : []),
      ],
    };
  }

  private static async saveExistingTemplate(
    data: SaveTemplateData,
    templateId: string,
    now: number
  ): Promise<WorkoutTemplate> {
    const template = await database.get<WorkoutTemplate>('workout_templates').find(templateId);
    const existingExercises = await database
      .get<WorkoutTemplateExercise>('workout_template_exercises')
      .query(Q.where('template_id', templateId), Q.where('deleted_at', Q.eq(null)))
      .fetch();
    const existingExerciseIds = existingExercises.map((te) => te.id);
    const [existingSets, existingSchedules, existingMemberships] = await Promise.all([
      existingExerciseIds.length > 0
        ? database
            .get<WorkoutTemplateSet>('workout_template_sets')
            .query(
              Q.where('template_exercise_id', Q.oneOf(existingExerciseIds)),
              Q.where('deleted_at', Q.eq(null))
            )
            .fetch()
        : Promise.resolve([]),
      database
        .get<Schedule>('schedules')
        .query(Q.where('template_id', templateId), Q.where('deleted_at', Q.eq(null)))
        .fetch(),
      data.planIds !== undefined
        ? WorkoutPlanRepository.getMembershipsForTemplate(templateId).fetch()
        : Promise.resolve([]),
    ]);

    const owned = [
      template,
      ...existingExercises,
      ...existingSets,
      ...existingSchedules,
      ...existingMemberships,
    ];
    const stale = clearStalePending(owned);
    if (stale.length > 0) {
      const lastFailure = getLastCommitFailure();
      void captureMessage('Stale pending records cleared before saving a workout', {
        level: 'warning',
        tags: { context: 'WorkoutTemplateService.saveExistingTemplate' },
        extra: {
          templateId,
          staleCount: stale.length,
          stale: stale.slice(0, 10),
          lastCommitFailure: lastFailure
            ? {
                message: lastFailure.message,
                secondsAgo: Math.round((now - lastFailure.at) / 1000),
                recordCount: lastFailure.recordCount,
              }
            : null,
        },
      }).catch(() => undefined);
    }

    await commitPrepared(database, owned, async () => {
      let membershipRecords: Model[] = [];
      let activePlanIds: string[] = [];

      if (data.planIds !== undefined) {
        ({ activePlanIds, records: membershipRecords } =
          await WorkoutPlanService.prepareSyncTemplateMemberships(templateId, data.planIds, now));
      } else if (data.selectedDays.length > 0) {
        activePlanIds = await WorkoutPlanService.getActivePlanIdsForTemplate(templateId);
      }

      const alreadyPrepared = new Set(membershipRecords.map((record) => record.id));
      const softDelete = <T extends Model & { deletedAt?: number; updatedAt: number }>(record: T) =>
        record.prepareUpdate((draft) => {
          draft.deletedAt = now;
          draft.updatedAt = now;
        });

      return [
        template.prepareUpdate((t) => {
          t.name = data.name;
          t.description = data.description || undefined;
          t.workoutInsightsType =
            data.workoutInsightsType != null
              ? parseWorkoutInsightsType(data.workoutInsightsType)
              : parseWorkoutInsightsType(t.workoutInsightsType);
          t.type = data.type ?? t.type;
          t.icon = data.icon ?? t.icon;
          t.weekDaysJson = undefined;
          t.updatedAt = now;
        }),
        ...existingSchedules
          .filter((schedule) => !alreadyPrepared.has(schedule.id))
          .map(softDelete),
        ...this.prepareTemplateExerciseGraph(
          templateId,
          data.exercises,
          now,
          existingExercises,
          existingSets
        ),
        ...membershipRecords,
        ...(activePlanIds.length === 0
          ? this.prepareSchedules(templateId, data.selectedDays, now)
          : []),
      ];
    });

    return template;
  }

  private static async saveTemplateInWriter(
    data: SaveTemplateData,
    now: number
  ): Promise<WorkoutTemplate> {
    if (data.templateId) {
      return this.saveExistingTemplate(data, data.templateId, now);
    }

    const { records, template } = await this.prepareNewTemplateSave(data, now);
    await database.batch(...records);
    return template;
  }

  static async createPlanWithTemplates(
    planData: Omit<CreateWorkoutPlanData, 'memberships'>,
    inputs: PlanTemplateInput[]
  ): Promise<{ plan: WorkoutPlan; templates: WorkoutTemplate[] }> {
    if (inputs.length === 0) {
      throw new Error('A workout plan requires at least one template');
    }

    return database.write(async () => {
      const now = Date.now();
      const prepared = inputs.map((input) => this.prepareNewTemplate(input.template, now));
      const { plan, records: planRecords } = await WorkoutPlanService.prepareCreatePlan(
        {
          ...planData,
          memberships: prepared.map(({ template }, index) => ({
            templateId: template.id,
            weekDays: inputs[index].weekDays,
            position: inputs[index].position ?? index,
          })),
        },
        now
      );

      await database.batch(...prepared.flatMap(({ records }) => records), ...planRecords);

      return { plan, templates: prepared.map(({ template }) => template) };
    });
  }

  static async getAllTemplatesWithMetadata(scope: 'active' | 'archived' = 'active'): Promise<
    {
      id: string;
      name: string;
      description?: string;
      type?: string;
      icon?: string;
      exerciseCount: number;
      lastCompleted?: string;
      lastCompletedTimestamp?: number;
      duration?: string;
      image?: any;
    }[]
  > {
    const templates =
      scope === 'archived'
        ? await WorkoutTemplateRepository.getArchived().fetch()
        : await WorkoutTemplateRepository.getActive().fetch();

    const templatesWithMetadata = await Promise.all(
      templates.map((template) => this.processTemplateMetadata(template))
    );

    templatesWithMetadata.sort((a, b) => {
      if (a.lastCompletedTimestamp && !b.lastCompletedTimestamp) {
        return -1;
      }

      if (!a.lastCompletedTimestamp && b.lastCompletedTimestamp) {
        return 1;
      }

      if (a.lastCompletedTimestamp && b.lastCompletedTimestamp) {
        return b.lastCompletedTimestamp - a.lastCompletedTimestamp;
      }

      return 0;
    });

    return templatesWithMetadata;
  }

  private static async processTemplateMetadata(template: WorkoutTemplate): Promise<{
    id: string;
    name: string;
    description?: string;
    type?: string;
    icon?: string;
    exerciseCount: number;
    lastCompleted?: string;
    lastCompletedTimestamp?: number;
    duration?: string;
    image?: any;
  }> {
    const templateExercises = (await template.templateExercises?.fetch()) ?? [];
    const exerciseCount = templateExercises.filter((te) => !te.deletedAt).length;

    const workoutLogs = await database
      .get<WorkoutLog>('workout_logs')
      .query(
        Q.where('template_id', template.id),
        Q.where('completed_at', Q.notEq(null)),
        Q.where('deleted_at', Q.eq(null)),
        Q.sortBy('completed_at', Q.desc),
        Q.take(1)
      )
      .fetch();

    let lastCompleted: string | undefined;
    let lastCompletedTimestamp: number | undefined;
    let duration: string | undefined;

    if (workoutLogs.length > 0) {
      const lastLog = workoutLogs[0];
      lastCompletedTimestamp = lastLog.completedAt || undefined;

      if (lastCompletedTimestamp) {
        const date = new Date(lastCompletedTimestamp);
        const now = new Date();
        const diffMs = now.getTime() - date.getTime();
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

        if (diffDays === 0) {
          lastCompleted = i18n.t('common.today');
        } else if (diffDays === 1) {
          lastCompleted = i18n.t('common.yesterday');
        } else if (diffDays < 7) {
          lastCompleted = i18n.t('common.daysAgo', { count: diffDays });
        } else if (diffDays < 14) {
          lastCompleted = i18n.t('common.oneWeekAgo');
        } else if (diffDays < 30) {
          const weeks = Math.floor(diffDays / 7);
          lastCompleted = i18n.t('common.weeksAgo', { count: weeks });
        } else {
          const months = Math.floor(diffDays / 30);
          lastCompleted = i18n.t('common.monthsAgo', { count: months });
        }

        if (lastLog.startedAt && lastLog.completedAt) {
          const durationMinutes = Math.round((lastLog.completedAt - lastLog.startedAt) / 60000);
          if (durationMinutes < 60) {
            duration = i18n.t('common.duration.minutesShort', { minutes: durationMinutes });
          } else {
            const hours = Math.floor(durationMinutes / 60);
            const mins = durationMinutes % 60;
            duration =
              mins > 0
                ? i18n.t('common.duration.hoursMinutes', { hours, minutes: mins })
                : i18n.t('common.duration.hoursOnly', { hours });
          }
        }
      }
    }

    return {
      id: template.id,
      name: template.name ?? '',
      description: template.description || undefined,
      type: template.type ?? undefined,
      icon: template.icon ?? undefined,
      exerciseCount,
      lastCompleted,
      lastCompletedTimestamp,
      duration,
      image: require('../../assets/musclog-icon-fallback.png'),
    };
  }

  static async getWorkoutTemplatesPaginated(
    limit: number,
    offset: number
  ): Promise<WorkoutTemplate[]> {
    let query = WorkoutTemplateRepository.getActive();
    if (limit > 0) {
      if (offset > 0) {
        query = query.extend(Q.skip(offset), Q.take(limit));
      } else {
        query = query.extend(Q.take(limit));
      }
    }

    return await query.fetch();
  }

  static async getTemplatesWithMetadataPaginated(
    limit?: number,
    offset?: number,
    scope: 'active' | 'archived' = 'active'
  ): Promise<
    {
      id: string;
      name: string;
      description?: string;
      type?: string;
      icon?: string;
      exerciseCount: number;
      lastCompleted?: string;
      lastCompletedTimestamp?: number;
      duration?: string;
      image?: any;
    }[]
  > {
    let query =
      scope === 'archived'
        ? WorkoutTemplateRepository.getArchived()
        : WorkoutTemplateRepository.getActive();

    if (limit) {
      if (offset !== undefined && offset !== null && offset > 0) {
        query = query.extend(Q.skip(offset), Q.take(limit));
      } else {
        query = query.extend(Q.take(limit));
      }
    }

    const templates = await query.fetch();

    const templatesWithMetadata = await Promise.all(
      templates.map((template) => this.processTemplateMetadata(template))
    );

    templatesWithMetadata.sort((a, b) => {
      if (a.lastCompletedTimestamp && !b.lastCompletedTimestamp) {
        return -1;
      }

      if (!a.lastCompletedTimestamp && b.lastCompletedTimestamp) {
        return 1;
      }

      if (a.lastCompletedTimestamp && b.lastCompletedTimestamp) {
        return b.lastCompletedTimestamp - a.lastCompletedTimestamp;
      }

      return 0;
    });

    return templatesWithMetadata;
  }

  private static calculateSuggestedWeight(
    userWeightKg: number,
    loadMultiplier: number,
    liftingExperience: string,
    age: number,
    isBodyweight: boolean,
    units: Units
  ): number {
    if (isBodyweight || loadMultiplier === 0) {
      return 0;
    }

    let experienceFactor: number;
    switch (liftingExperience) {
      case 'beginner':
        experienceFactor = 0.4;
        break;
      case 'intermediate':
        experienceFactor = 1.0;
        break;
      case 'advanced':
        experienceFactor = 1.0;
        break;
      default:
        experienceFactor = 1.0;
    }

    let ageFactor: number;
    if (age < 35) {
      ageFactor = 1.0;
    } else if (age < 50) {
      ageFactor = 0.95;
    } else if (age < 65) {
      ageFactor = 0.9;
    } else {
      ageFactor = 0.85;
    }

    const suggestedWeightKg = userWeightKg * loadMultiplier * experienceFactor * ageFactor;

    return roundWeightForUnits(suggestedWeightKg, units);
  }

  static async getSuggestedWeightAndRepsForExercise(
    exerciseId: string
  ): Promise<{ weightKg: number; reps: number }> {
    const defaultReps = 10;
    const defaultRepsIsolation = 14;

    let exercise: Exercise | null = null;
    try {
      exercise = await database.get<Exercise>('exercises').find(exerciseId);
    } catch {
      return { weightKg: 0, reps: defaultReps };
    }

    const gym = await GymService.getActiveGym().catch(() => null);
    const units = (await ExerciseUserSettingsService.getWeightUnitsResolver(gym))(exerciseId);

    try {
      const projection = await WorkoutProgressionService.projectAdHocExercise(exercise);
      if (projection?.sets[0]) {
        return { weightKg: projection.sets[0].weight, reps: projection.sets[0].reps };
      }
    } catch (err) {
      console.warn('Failed to fetch suggested weight from history:', err);
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      handleError(err, 'WorkoutTemplateService.getSuggestedWeight');
    }

    const user = await UserService.getCurrentUser();
    const weightMetric = await UserMetricService.getLatest('weight');

    let userWeightKg = 70;
    if (weightMetric) {
      const decrypted = await weightMetric.getDecrypted();
      userWeightKg = decrypted.value;
      if (decrypted.unit === 'lbs') {
        userWeightKg = convert(decrypted.value, 'lb').to('kg') as number;
      }
    }

    const liftingExperience = user?.liftingExperience || 'intermediate';
    const age = user ? user.getAge() : 30;
    const equipmentType = exercise.equipmentType?.toLowerCase() || '';
    const isBodyweight =
      equipmentType.includes('bodyweight') || equipmentType.includes('body weight');
    const loadMultiplier = exercise.loadMultiplier ?? 1.0;

    const weightKg = this.calculateSuggestedWeight(
      userWeightKg,
      loadMultiplier,
      liftingExperience,
      age,
      isBodyweight,
      units
    );

    const reps = exercise.mechanicType === 'compound' ? defaultReps : defaultRepsIsolation;

    return { weightKg, reps };
  }

  static async createWorkoutsFromJsonTemplate(
    rawTemplate: RawWorkoutTemplate,
    options: {
      cycleType?: 'weekly';
      weekDays?: number[];
    } = {}
  ): Promise<{ plan: WorkoutPlan | null; templates: WorkoutTemplate[] }> {
    const theme = await getTheme();
    if (!Array.isArray(rawTemplate.exercises)) {
      throw new Error('Template exercises must be an array');
    }

    const exercises = rawTemplate.exercises.filter(
      (
        e
      ): e is RawWorkoutTemplateExercise & {
        exerciseSlug: string;
        day: number;
        sets: number;
        reps: number;
      } =>
        typeof e === 'object' &&
        e !== null &&
        typeof e.exerciseSlug === 'string' &&
        e.exerciseSlug.length > 0 &&
        typeof e.day === 'number' &&
        typeof e.sets === 'number' &&
        typeof e.reps === 'number'
    );

    if (exercises.length === 0) {
      throw new Error('Template has no valid exercises');
    }

    const user = await UserService.getCurrentUser();
    const weightMetric = await UserMetricService.getLatest('weight');

    let userWeightKg = 70;
    if (weightMetric) {
      const decrypted = await weightMetric.getDecrypted();
      userWeightKg = decrypted.value;
      if (decrypted.unit === 'lbs') {
        userWeightKg = convert(decrypted.value, 'lb').to('kg') as number;
      }
    }

    const liftingExperience = user?.liftingExperience || 'intermediate';

    const age = user ? user.getAge() : 30;

    const allExercises = await database
      .get<Exercise>('exercises')
      .query(Q.where('deleted_at', Q.eq(null)), Q.sortBy('created_at', Q.asc))
      .fetch();
    const exerciseById = new Map(allExercises.map((exercise) => [exercise.id, exercise]));
    const unitsFor = await ExerciseUserSettingsService.getWeightUnitsResolver(
      await GymService.getActiveGym().catch(() => null)
    );

    const exercisesByDay = new Map<number, typeof exercises>();
    exercises.forEach((exercise) => {
      const day = exercise.day;
      if (!exercisesByDay.has(day)) {
        exercisesByDay.set(day, []);
      }

      exercisesByDay.get(day)!.push(exercise);
    });

    const days = Array.from(exercisesByDay.keys()).sort((a, b) => a - b);

    const planTemplates: PlanTemplateInput[] = [];

    for (const day of days) {
      const dayExercises = exercisesByDay.get(day)!;

      const exerciseMap = new Map<string, (typeof exercises)[0]>();
      dayExercises.forEach((exercise) => {
        if (!exerciseMap.has(exercise.exerciseSlug)) {
          exerciseMap.set(exercise.exerciseSlug, exercise);
        }
      });

      const exercisesInWorkout: ExerciseInWorkout[] = [];
      for (const [exerciseSlug, exerciseData] of exerciseMap) {
        const databaseExerciseId = appExerciseId(exerciseSlug);
        const dbExercise = exerciseById.get(databaseExerciseId);
        if (!dbExercise) {
          console.warn(`Exercise slug ${exerciseSlug} not found in database, skipping`);
          continue;
        }

        const equipmentType = dbExercise.equipmentType?.toLowerCase() || '';
        const isBodyweight =
          equipmentType.includes('bodyweight') || equipmentType.includes('body weight');

        const Icon = isBodyweight ? User : Dumbbell;
        const iconBgColor = isBodyweight
          ? theme.colors.background.ink5
          : theme.colors.accent.primary10;
        const iconColor = isBodyweight ? theme.colors.text.secondary : theme.colors.accent.primary;

        const loadMultiplier = dbExercise.loadMultiplier ?? 1.0;
        const suggestedWeight = this.calculateSuggestedWeight(
          userWeightKg,
          loadMultiplier,
          liftingExperience,
          age,
          isBodyweight,
          unitsFor(databaseExerciseId)
        );

        exercisesInWorkout.push({
          id: databaseExerciseId,
          label: dbExercise.name ?? '',
          description: `${exerciseData.sets} sets × ${exerciseData.reps} reps`,
          icon: Icon,
          iconBgColor,
          iconColor,
          groupId: exerciseData.supersetGroup
            ? `${rawTemplate.title}-day-${day}-${exerciseData.supersetGroup}`
            : undefined,
          notes:
            [
              typeof exerciseData.minReps === 'number' && exerciseData.minReps !== exerciseData.reps
                ? `Target ${exerciseData.minReps}–${exerciseData.reps} reps`
                : undefined,
              exerciseData.notes,
            ]
              .filter((note): note is string => !!note)
              .join(' • ') || undefined,
          sets: exerciseData.sets,
          reps: exerciseData.reps,
          weight: suggestedWeight,
          isBodyweight,
          restTimeAfter: exerciseData.restTimeAfter,
          progression: parseProgressionRule(JSON.stringify(exerciseData.progression)),
        });
      }

      if (exercisesInWorkout.length === 0) {
        console.warn(`No valid exercises for day ${day}, skipping template creation`);
        continue;
      }

      const dayName = rawTemplate.dayNames?.[String(day)];
      const templateName =
        dayName ?? i18n.t('workouts.plans.defaultDayName', { day, defaultValue: `Day ${day}` });

      planTemplates.push({
        template: {
          name: templateName,
          description: rawTemplate.description,
          type: DEFAULT_WORKOUT_TYPE,
          icon: undefined,
          exercises: exercisesInWorkout,
          selectedDays: [],
        },
        position: planTemplates.length,
      });
    }

    if (planTemplates.length === 0) {
      return { plan: null, templates: [] };
    }

    const weekly = options.cycleType === 'weekly' && (options.weekDays?.length ?? 0) > 0;
    let inputs = planTemplates;
    if (weekly) {
      const assigned = distributeWeekDays(planTemplates.length, options.weekDays ?? []);
      inputs = planTemplates
        .map((input, index) => ({ ...input, weekDays: assigned[index] }))
        .filter((input) => input.weekDays.length > 0)
        .map((input, index) => ({ ...input, position: index }));
    }

    return this.createPlanWithTemplates(
      {
        name: rawTemplate.title,
        description: rawTemplate.description,
        difficulty: rawTemplate.difficulty,
        icon: rawTemplate.icon,
        cycleType: weekly ? 'weekly' : 'rotating',
      },
      inputs
    );
  }

  static async archiveTemplate(templateId: string): Promise<void> {
    const template = await database.get<WorkoutTemplate>('workout_templates').find(templateId);
    await template.archive();
  }

  static async unarchiveTemplate(templateId: string): Promise<void> {
    const template = await database.get<WorkoutTemplate>('workout_templates').find(templateId);
    await template.unarchive();
  }

  static async duplicateTemplate(templateId: string): Promise<WorkoutTemplate> {
    return await database.write(async () => {
      const { template, templateExercises, sets, schedule } =
        await this.getTemplateWithDetails(templateId);

      if (template.deletedAt) {
        throw new Error('Cannot duplicate deleted template');
      }

      const now = Date.now();

      const newTemplate = await database.get<WorkoutTemplate>('workout_templates').create((t) => {
        t.name = `${template.name} (Copy)`;
        t.description = template.description;
        t.workoutInsightsType = parseWorkoutInsightsType(template.workoutInsightsType);
        t.type = template.type ?? DEFAULT_WORKOUT_TYPE;
        t.icon = template.icon ?? undefined;
        t.weekDaysJson = undefined;
        t.isArchived = false;
        t.createdAt = now;
        t.updatedAt = now;
      });

      const templateExercisesCollection = database.get<WorkoutTemplateExercise>(
        'workout_template_exercises'
      );
      const templateSetsCollection = database.get<WorkoutTemplateSet>('workout_template_sets');

      const oldToNewExerciseId = new Map<string, WorkoutTemplateExercise>();
      const preparedExercises: WorkoutTemplateExercise[] = [];
      const preparedSets: WorkoutTemplateSet[] = [];

      for (const te of templateExercises) {
        const newExercise = templateExercisesCollection.prepareCreate((newTe) => {
          newTe.templateId = newTemplate.id;
          newTe.exerciseId = te.exerciseId;
          newTe.notes = te.notes;
          newTe.exerciseOrder = te.exerciseOrder;
          newTe.groupId = te.groupId;
          newTe.progressionJson = te.progressionJson;
          newTe.createdAt = now;
          newTe.updatedAt = now;
        });
        preparedExercises.push(newExercise);
        oldToNewExerciseId.set(te.id, newExercise);
      }

      for (const set of sets) {
        const newExercise = oldToNewExerciseId.get(set.templateExerciseId);
        if (!newExercise) {
          continue;
        }

        preparedSets.push(
          templateSetsCollection.prepareCreate((ts) => {
            ts.templateExerciseId = newExercise.id;
            ts.targetReps = set.targetReps;
            ts.targetWeight = set.targetWeight;
            ts.restTimeAfter = set.restTimeAfter;
            ts.setOrder = set.setOrder;
            ts.setType = set.setType ?? 'normal';
            ts.createdAt = now;
            ts.updatedAt = now;
          })
        );
      }

      const schedulesCollection = database.get<Schedule>('schedules');
      const preparedSchedules =
        schedule.length > 0
          ? schedule.map((sched) =>
              schedulesCollection.prepareCreate((s) => {
                s.templateId = newTemplate.id;
                s.dayOfWeek = sched.dayOfWeek;
                s.reminderTime = sched.reminderTime;
                s.createdAt = now;
                s.updatedAt = now;
              })
            )
          : (template.weekDaysJson ?? []).map((dayIndex) =>
              schedulesCollection.prepareCreate((s) => {
                s.templateId = newTemplate.id;
                s.dayOfWeek = indexToDayName(dayIndex);
                s.createdAt = now;
                s.updatedAt = now;
              })
            );

      await database.batch(...preparedExercises, ...preparedSets, ...preparedSchedules);

      return newTemplate;
    });
  }

  static async getArchivedTemplatesWithMetadata(): Promise<
    {
      id: string;
      name: string;
      description?: string;
      exerciseCount: number;
      lastCompleted?: string;
      lastCompletedTimestamp?: number;
      duration?: string;
      image?: any;
    }[]
  > {
    const templates = await WorkoutTemplateRepository.getArchived().fetch();

    const templateIds = templates.map((template) => template.id);
    const liveOnly = Q.where('deleted_at', Q.eq(null));
    const [templateExercises, workoutLogs] = await Promise.all([
      fetchByIds<WorkoutTemplateExercise>(
        'workout_template_exercises',
        'template_id',
        templateIds,
        liveOnly
      ),
      fetchByIds<WorkoutLog>('workout_logs', 'template_id', templateIds, liveOnly),
    ]);

    const exerciseCountByTemplateId = new Map<string, number>();
    for (const exercise of templateExercises) {
      exerciseCountByTemplateId.set(
        exercise.templateId,
        (exerciseCountByTemplateId.get(exercise.templateId) ?? 0) + 1
      );
    }

    const lastCompletedAtByTemplateId = new Map<string, number>();
    for (const { templateId, completedAt } of workoutLogs) {
      if (
        templateId &&
        completedAt &&
        completedAt > (lastCompletedAtByTemplateId.get(templateId) ?? 0)
      ) {
        lastCompletedAtByTemplateId.set(templateId, completedAt);
      }
    }

    const templatesWithMetadata = templates.map((template) => {
      const lastCompletedTimestamp = lastCompletedAtByTemplateId.get(template.id);

      return {
        id: template.id,
        name: template.name,
        description: template.description,
        exerciseCount: exerciseCountByTemplateId.get(template.id) ?? 0,
        lastCompleted:
          lastCompletedTimestamp === undefined
            ? undefined
            : this.formatRelativeDate(lastCompletedTimestamp),
        lastCompletedTimestamp,
      };
    });

    return templatesWithMetadata;
  }

  private static formatRelativeDate(timestamp: number): string {
    const now = Date.now();
    const diffMs = now - timestamp;
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 0) {
      return i18n.t('common.today');
    }

    if (diffDays === 1) {
      return i18n.t('common.yesterday');
    }

    if (diffDays < 7) {
      return i18n.t('common.daysAgo', { count: diffDays });
    }

    if (diffDays < 30) {
      const weeks = Math.floor(diffDays / 7);
      if (weeks === 1) {
        return i18n.t('common.oneWeekAgo');
      }

      return i18n.t('common.weeksAgo', { count: weeks });
    }

    if (diffDays < 365) {
      const months = Math.floor(diffDays / 30);
      return i18n.t('common.monthsAgo', { count: months });
    }

    const years = Math.floor(diffDays / 365);
    return i18n.t('common.yearsAgo', { count: years });
  }

  static async getShareMessage(templateId: string): Promise<string> {
    const { template, templateExercises, sets } = await this.getTemplateWithDetails(templateId);
    const exerciseIds = [
      ...new Set(templateExercises.map((te) => te.exerciseId).filter(Boolean)),
    ] as string[];
    const exercises =
      exerciseIds.length > 0
        ? await database
            .get<Exercise>('exercises')
            .query(Q.where('id', Q.oneOf(exerciseIds)))
            .fetch()
        : [];
    const exerciseNames = templateExercises
      .map((te) => exercises.find((e) => e.id === te.exerciseId)?.name)
      .filter(Boolean) as string[];
    const share = buildTemplateShare({
      name: template.name ?? '',
      description: template.description,
      exercises: templateExercises.map((te) => ({
        exerciseId: te.exerciseId,
        notes: te.notes,
        groupId: te.groupId,
        sets: sets
          .filter((set) => set.templateExerciseId === te.id)
          .map((set) => ({
            targetReps: set.targetReps,
            restTimeAfter: set.restTimeAfter,
            setType: set.setType,
          })),
      })),
    });
    const lines = [
      template.name ?? '',
      ...(template.description ? [template.description] : []),
      ...(exerciseNames.length > 0 ? ['', ...exerciseNames.map((name) => `• ${name}`)] : []),
      ...(share ? ['', i18n.t('workouts.shareOpenLink'), share.url] : []),
    ];
    return lines.join('\n');
  }

  static async deleteTemplate(id: string): Promise<number> {
    return this.deleteTemplateInternal(id);
  }

  static async restoreTemplate(id: string, deletedAt: number): Promise<void> {
    await database.write(async () => {
      const template = await database.get<WorkoutTemplate>('workout_templates').find(id);
      const templateExercises = await database
        .get<WorkoutTemplateExercise>('workout_template_exercises')
        .query(Q.where('template_id', id), Q.where('deleted_at', deletedAt))
        .fetch();
      const templateExerciseIds = templateExercises.map((te) => te.id);
      const sets =
        templateExerciseIds.length > 0
          ? await database
              .get<WorkoutTemplateSet>('workout_template_sets')
              .query(
                Q.where('template_exercise_id', Q.oneOf(templateExerciseIds)),
                Q.where('deleted_at', deletedAt)
              )
              .fetch()
          : [];
      const schedules = await database
        .get<Schedule>('schedules')
        .query(Q.where('template_id', id), Q.where('deleted_at', deletedAt))
        .fetch();

      const now = Date.now();
      await database.batch(
        ...[template, ...templateExercises, ...sets, ...schedules].map((record) =>
          prepareRestoreFromSoftDelete(record, now)
        )
      );
    });
  }

  private static async deleteTemplateInternal(
    id: string,
    repairAttempted = false
  ): Promise<number> {
    try {
      return await database.write(async () => {
        const now = Date.now();
        const template = await database.get<WorkoutTemplate>('workout_templates').find(id);

        const templateExercises = await database
          .get<WorkoutTemplateExercise>('workout_template_exercises')
          .query(Q.where('template_id', id), Q.where('deleted_at', Q.eq(null)))
          .fetch();

        const templateExerciseIds = templateExercises.map((te) => te.id);

        const sets =
          templateExerciseIds.length > 0
            ? await database
                .get<WorkoutTemplateSet>('workout_template_sets')
                .query(
                  Q.where('template_exercise_id', Q.oneOf(templateExerciseIds)),
                  Q.where('deleted_at', Q.eq(null))
                )
                .fetch()
            : [];

        const schedules = await database
          .get<Schedule>('schedules')
          .query(Q.where('template_id', id), Q.where('deleted_at', Q.eq(null)))
          .fetch();

        await database.batch(
          prepareSoftDelete(template, now),
          ...sets.map((set) => prepareSoftDelete(set, now)),
          ...templateExercises.map((te) => prepareSoftDelete(te, now)),
          ...schedules.map((schedule) => prepareSoftDelete(schedule, now))
        );

        return now;
      });
    } catch (error) {
      if (!repairAttempted) {
        const repair = await DatabaseRepairService.repairIfNeeded(
          error,
          REPAIR_DESCRIPTORS.workoutTemplates
        );

        if (repair.attempted && (repair.reindexed || repair.deletedRootIds.length > 0)) {
          return this.deleteTemplateInternal(id, true);
        }
      }

      throw error;
    }
  }

  static async updateTemplate(
    id: string,
    updates: {
      name?: string;
      description?: string;
      isArchived?: boolean;
      icon?: string;
    }
  ): Promise<WorkoutTemplate> {
    return await database.write(async () => {
      const template = await database.get<WorkoutTemplate>('workout_templates').find(id);

      if (template.deletedAt) {
        throw new Error('Cannot update deleted template');
      }

      await template.update((record) => {
        if (updates.name !== undefined) {
          record.name = updates.name;
        }

        if (updates.description !== undefined) {
          record.description = updates.description;
        }

        if (updates.isArchived !== undefined) {
          record.isArchived = updates.isArchived;
        }

        if (updates.icon !== undefined) {
          record.icon = updates.icon;
        }

        record.updatedAt = Date.now();
      });

      return template;
    });
  }
}
