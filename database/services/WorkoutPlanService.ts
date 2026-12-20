import { Model, Q } from '@nozbe/watermelondb';

import {
  DEFAULT_WORKOUT_PLAN_CYCLE_TYPE,
  type WorkoutPlanCycleType,
} from '@/constants/workoutPlans';
import { database } from '@/database/database-instance';
import Schedule from '@/database/models/Schedule';
import WorkoutPlan from '@/database/models/WorkoutPlan';
import WorkoutPlanTemplate from '@/database/models/WorkoutPlanTemplate';
import { WorkoutPlanRepository } from '@/database/repositories/WorkoutPlanRepository';

export interface PlanMembershipInput {
  templateId: string;
  weekDays?: number[];
  position?: number;
}

export interface CreateWorkoutPlanData {
  name: string;
  description?: string;
  cycleType?: WorkoutPlanCycleType;
  icon?: string;
  difficulty?: string;
  memberships?: PlanMembershipInput[];
}

export interface UpdateWorkoutPlanData {
  name?: string;
  description?: string | null;
  cycleType?: WorkoutPlanCycleType;
  icon?: string | null;
  difficulty?: string | null;
}

export interface PlanWithMemberships {
  plan: WorkoutPlan;
  memberships: WorkoutPlanTemplate[];
}

function sameWeekDays(left?: number[], right?: number[]): boolean {
  const a = left ?? [];
  const b = right ?? [];
  return a.length === b.length && a.every((day, index) => day === b[index]);
}

function normalizeWeekDays(
  cycleType: WorkoutPlanCycleType,
  weekDays?: number[]
): number[] | undefined {
  if (cycleType === 'rotating' || !weekDays || weekDays.length === 0) {
    return undefined;
  }

  return [...new Set(weekDays)]
    .filter((day) => Number.isInteger(day) && day >= 0 && day <= 6)
    .sort((a, b) => a - b);
}

function uniqueMembershipInputs(inputs: PlanMembershipInput[]): PlanMembershipInput[] {
  const seen = new Set<string>();
  return inputs.filter((input) => {
    if (!input.templateId || seen.has(input.templateId)) {
      return false;
    }

    seen.add(input.templateId);
    return true;
  });
}

export class WorkoutPlanService {
  private static async prepareStandaloneScheduleCleanup(
    templateIds: string[],
    now: number
  ): Promise<Model[]> {
    if (templateIds.length === 0) {
      return [];
    }

    const schedules = await database
      .get<Schedule>('schedules')
      .query(Q.where('template_id', Q.oneOf(templateIds)), Q.where('deleted_at', Q.eq(null)))
      .fetch();

    return schedules.map((schedule) =>
      schedule.prepareUpdate((record) => {
        record.deletedAt = now;
        record.updatedAt = now;
      })
    );
  }

  static async prepareCreatePlan(
    data: CreateWorkoutPlanData,
    now = Date.now()
  ): Promise<{ plan: WorkoutPlan; records: Model[] }> {
    const cycleType = data.cycleType ?? DEFAULT_WORKOUT_PLAN_CYCLE_TYPE;
    const memberships = uniqueMembershipInputs(data.memberships ?? []);
    const plan = database.get<WorkoutPlan>('workout_plans').prepareCreate((record) => {
      record.name = data.name.trim();
      record.description = data.description?.trim() || undefined;
      record.cycleType = cycleType;
      record.icon = data.icon;
      record.difficulty = data.difficulty;
      record.createdAt = now;
      record.updatedAt = now;
    });

    return {
      plan,
      records: [
        plan,
        ...this.prepareMembershipChanges(plan.id, cycleType, [], memberships, now),
        ...(await this.prepareStandaloneScheduleCleanup(
          memberships.map((membership) => membership.templateId),
          now
        )),
      ],
    };
  }

  static async createPlan(data: CreateWorkoutPlanData): Promise<WorkoutPlan> {
    return database.write(async () => {
      const { plan, records } = await this.prepareCreatePlan(data);
      await database.batch(...records);
      return plan;
    });
  }

  static async savePlan(
    planId: string,
    patch: UpdateWorkoutPlanData,
    memberships: PlanMembershipInput[]
  ): Promise<void> {
    const normalizedInputs = uniqueMembershipInputs(memberships);
    await database.write(async () => {
      const plan = await database.get<WorkoutPlan>('workout_plans').find(planId);
      const existing = await WorkoutPlanRepository.getMembershipsForPlan(planId).fetch();
      const nextCycleType = patch.cycleType ?? plan.cycleType;
      const now = Date.now();

      await database.batch(
        this.preparePlanUpdate(plan, patch, now),
        ...this.prepareMembershipChanges(planId, nextCycleType, existing, normalizedInputs, now),
        ...(plan.archivedAt == null
          ? await this.prepareStandaloneScheduleCleanup(
              normalizedInputs.map((membership) => membership.templateId),
              now
            )
          : [])
      );
    });
  }

  private static preparePlanUpdate(
    plan: WorkoutPlan,
    patch: UpdateWorkoutPlanData,
    now: number
  ): WorkoutPlan {
    return plan.prepareUpdate((record) => {
      if (patch.name !== undefined) {
        record.name = patch.name.trim();
      }

      if (patch.description !== undefined) {
        record.description = patch.description?.trim() || undefined;
      }

      if (patch.cycleType !== undefined) {
        record.cycleType = patch.cycleType;
      }

      if (patch.icon !== undefined) {
        record.icon = patch.icon || undefined;
      }

      if (patch.difficulty !== undefined) {
        record.difficulty = patch.difficulty || undefined;
      }

      record.updatedAt = now;
    });
  }

  static async setArchived(planId: string, archived: boolean): Promise<void> {
    await database.write(async () => {
      const plan = await database.get<WorkoutPlan>('workout_plans').find(planId);
      if (plan.deletedAt != null || (plan.archivedAt != null) === archived) {
        return;
      }

      const now = Date.now();
      await database.batch(
        plan.prepareUpdate((record) => {
          record.archivedAt = archived ? now : undefined;
          record.updatedAt = now;
        })
      );
    });
  }

  static async deletePlan(planId: string): Promise<void> {
    const plan = await database.get<WorkoutPlan>('workout_plans').find(planId);
    await plan.markAsDeleted();
  }

  private static prepareMembershipChanges(
    planId: string,
    cycleType: WorkoutPlanCycleType,
    existing: WorkoutPlanTemplate[],
    memberships: PlanMembershipInput[],
    now: number
  ): Model[] {
    const existingByTemplate = new Map(
      existing.map((membership) => [membership.templateId, membership])
    );
    const desiredTemplateIds = new Set(memberships.map((membership) => membership.templateId));
    const collection = database.get<WorkoutPlanTemplate>('workout_plan_templates');
    const records: Model[] = [];

    memberships.forEach((input, index) => {
      const position = input.position ?? index;
      const weekDays = normalizeWeekDays(cycleType, input.weekDays);
      const current = existingByTemplate.get(input.templateId);
      if (!current) {
        records.push(
          collection.prepareCreate((record) => {
            record.planId = planId;
            record.templateId = input.templateId;
            record.weekDays = weekDays;
            record.position = position;
            record.createdAt = now;
            record.updatedAt = now;
          })
        );
        return;
      }

      if (current.position !== position || !sameWeekDays(current.weekDays, weekDays)) {
        records.push(
          current.prepareUpdate((record) => {
            record.position = position;
            record.weekDays = weekDays;
            record.updatedAt = now;
          })
        );
      }
    });

    for (const membership of existing) {
      if (!desiredTemplateIds.has(membership.templateId)) {
        records.push(
          membership.prepareUpdate((record) => {
            record.deletedAt = now;
            record.updatedAt = now;
          })
        );
      }
    }

    return records;
  }

  static async setTemplatePlans(templateId: string, planIds: string[]): Promise<void> {
    await database.write(async () => {
      const { records } = await this.prepareSyncTemplateMemberships(
        templateId,
        planIds,
        Date.now()
      );
      if (records.length > 0) {
        await database.batch(...records);
      }
    });
  }

  static async getActivePlanIdsForTemplate(templateId: string): Promise<string[]> {
    const memberships = await WorkoutPlanRepository.getMembershipsForTemplate(templateId).fetch();
    const plans = await this.findLivePlans(memberships.map((membership) => membership.planId));
    const activeIds = new Set(
      plans.filter((plan) => plan.archivedAt == null).map((plan) => plan.id)
    );
    return [...new Set(memberships.map((membership) => membership.planId))].filter((id) =>
      activeIds.has(id)
    );
  }

  private static async findLivePlans(planIds: string[]): Promise<WorkoutPlan[]> {
    const unique = [...new Set(planIds.filter(Boolean))];
    if (unique.length === 0) {
      return [];
    }

    return database
      .get<WorkoutPlan>('workout_plans')
      .query(Q.where('id', Q.oneOf(unique)), Q.where('deleted_at', Q.eq(null)))
      .fetch();
  }

  static async prepareSyncTemplateMemberships(
    templateId: string,
    planIds: string[],
    now: number
  ): Promise<{ activePlanIds: string[]; records: Model[] }> {
    const existing = await WorkoutPlanRepository.getMembershipsForTemplate(templateId).fetch();
    const desiredPlanIds = [...new Set(planIds.filter(Boolean))];
    const livePlans = await this.findLivePlans([
      ...desiredPlanIds,
      ...existing.map((membership) => membership.planId),
    ]);
    const activeIds = new Set(
      livePlans.filter((plan) => plan.archivedAt == null).map((plan) => plan.id)
    );
    const archivedIds = new Set(
      livePlans.filter((plan) => plan.archivedAt != null).map((plan) => plan.id)
    );
    const activePlanIds = desiredPlanIds.filter((planId) => activeIds.has(planId));
    const keep = new Set(activePlanIds);
    const records: Model[] = existing
      // The assignment picker only shows active plans. An edit there must not
      // quietly erase membership in an archived plan.
      .filter((membership) => !keep.has(membership.planId) && !archivedIds.has(membership.planId))
      .map((membership) =>
        membership.prepareUpdate((record) => {
          record.deletedAt = now;
          record.updatedAt = now;
        })
      );

    const existingPlanIds = new Set(existing.map((membership) => membership.planId));
    const missingPlanIds = activePlanIds.filter((planId) => !existingPlanIds.has(planId));

    if (missingPlanIds.length > 0) {
      const siblings = await database
        .get<WorkoutPlanTemplate>('workout_plan_templates')
        .query(Q.where('plan_id', Q.oneOf(missingPlanIds)), Q.where('deleted_at', Q.eq(null)))
        .fetch();
      const collection = database.get<WorkoutPlanTemplate>('workout_plan_templates');

      for (const planId of missingPlanIds) {
        const positions = siblings
          .filter((membership) => membership.planId === planId)
          .map((membership) => membership.position);
        records.push(
          collection.prepareCreate((record) => {
            record.planId = planId;
            record.templateId = templateId;
            record.weekDays = undefined;
            record.position = positions.length > 0 ? Math.max(...positions) + 1 : 0;
            record.createdAt = now;
            record.updatedAt = now;
          })
        );
      }
    }

    if (activePlanIds.length > 0) {
      records.push(...(await this.prepareStandaloneScheduleCleanup([templateId], now)));
    }

    return { activePlanIds, records };
  }

  static async getPlanSnapshot(
    planId: string
  ): Promise<null | { plan: WorkoutPlan; memberships: WorkoutPlanTemplate[] }> {
    const plans = await database
      .get<WorkoutPlan>('workout_plans')
      .query(Q.where('id', planId), Q.where('deleted_at', Q.eq(null)))
      .fetch();
    const plan = plans[0];
    if (!plan) {
      return null;
    }

    return { plan, memberships: await WorkoutPlanRepository.getMembershipsForPlan(planId).fetch() };
  }

  static async getPlansWithMemberships(): Promise<PlanWithMemberships[]> {
    const [plans, memberships] = await Promise.all([
      WorkoutPlanRepository.getAll().fetch(),
      WorkoutPlanRepository.getAllMemberships().fetch(),
    ]);
    return plans.map((plan) => ({
      plan,
      memberships: memberships.filter((membership) => membership.planId === plan.id),
    }));
  }
}
