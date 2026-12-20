import '@/database/services/__tests__/cycleTestSetup';

import { database } from '@/database/database-instance';
import WorkoutLog from '@/database/models/WorkoutLog';
import WorkoutPlan from '@/database/models/WorkoutPlan';
import WorkoutPlanTemplate from '@/database/models/WorkoutPlanTemplate';
import WorkoutTemplate from '@/database/models/WorkoutTemplate';
import { WorkoutTodayRepository } from '@/database/repositories/WorkoutTodayRepository';
import { WorkoutPlanService } from '@/database/services/WorkoutPlanService';

const BASE_TIME = new Date(2026, 10, 10, 10, 0).getTime();

async function createTemplate(
  name: string,
  options: { isArchived?: boolean; deletedAt?: number } = {}
): Promise<WorkoutTemplate> {
  return database.write(() =>
    database.get<WorkoutTemplate>('workout_templates').create((record) => {
      record.name = name;
      record.isArchived = options.isArchived ?? false;
      record.deletedAt = options.deletedAt;
      record.createdAt = BASE_TIME;
      record.updatedAt = BASE_TIME;
    })
  );
}

async function createRotatingPlan(templates: WorkoutTemplate[]): Promise<WorkoutPlan> {
  return database.write(async () => {
    const plan = await database.get<WorkoutPlan>('workout_plans').create((record) => {
      record.name = 'PPL Rotation';
      record.cycleType = 'rotating';
      record.createdAt = BASE_TIME;
      record.updatedAt = BASE_TIME;
    });

    for (const [position, template] of templates.entries()) {
      await database.get<WorkoutPlanTemplate>('workout_plan_templates').create((record) => {
        record.planId = plan.id;
        record.templateId = template.id;
        record.position = position;
        record.createdAt = BASE_TIME;
        record.updatedAt = BASE_TIME;
      });
    }

    return plan;
  });
}

async function logCompletedWorkout(
  planId: string,
  templateId: string,
  completedAt: number
): Promise<WorkoutLog> {
  return database.write(() =>
    database.get<WorkoutLog>('workout_logs').create((record) => {
      record.planId = planId;
      record.templateId = templateId;
      record.workoutName = 'Session';
      record.startedAt = completedAt - 3600_000;
      record.completedAt = completedAt;
      record.exhaustionLevel = 5;
      record.workoutScore = 5;
      record.createdAt = completedAt;
      record.updatedAt = completedAt;
    })
  );
}

describe('WorkoutTodayRepository rotating plans', () => {
  it('advances to the next live workout when the last-done template is archived', async () => {
    const push = await createTemplate('Push');
    const pull = await createTemplate('Pull', { isArchived: true });
    const legs = await createTemplate('Legs');
    const plan = await createRotatingPlan([push, pull, legs]);

    await logCompletedWorkout(plan.id, pull.id, BASE_TIME + 1000);

    const upcoming = await WorkoutTodayRepository.upcoming(new Date(2026, 10, 11, 9, 0));

    expect(upcoming).toHaveLength(1);
    expect(upcoming[0].template.id).toBe(legs.id);
  });

  it('advances past multiple archived or deleted templates and wraps around', async () => {
    const a = await createTemplate('A');
    const b = await createTemplate('B', { deletedAt: BASE_TIME });
    const c = await createTemplate('C', { isArchived: true });
    const d = await createTemplate('D');
    const plan = await createRotatingPlan([a, b, c, d]);

    await logCompletedWorkout(plan.id, d.id, BASE_TIME + 1000);
    let upcoming = await WorkoutTodayRepository.upcoming(new Date(2026, 10, 11, 9, 0));
    expect(upcoming[0].template.id).toBe(a.id);

    await logCompletedWorkout(plan.id, b.id, BASE_TIME + 2000);
    upcoming = await WorkoutTodayRepository.upcoming(new Date(2026, 10, 11, 9, 0));
    expect(upcoming[0].template.id).toBe(d.id);
  });

  it('pauses rotation and new plan links while archived, then restores them without touching history', async () => {
    const template = await createTemplate('Push');
    const plan = await createRotatingPlan([template]);
    const date = new Date(2026, 10, 11, 9, 0);
    const oldLog = await template.startWorkout();
    expect(oldLog.planId).toBe(plan.id);
    expect(await WorkoutTodayRepository.upcoming(date)).toEqual([
      expect.objectContaining({ planId: plan.id, template }),
    ]);

    await WorkoutPlanService.setArchived(plan.id, true);

    expect(await WorkoutTodayRepository.upcoming(date)).toEqual([]);
    expect((await template.startWorkout()).planId).toBeFalsy();
    expect((await template.startWorkout(plan.id)).planId).toBeFalsy();
    expect(oldLog.planId).toBe(plan.id);
    expect((await WorkoutPlanService.getPlanSnapshot(plan.id))?.memberships).toHaveLength(1);

    await WorkoutPlanService.setArchived(plan.id, false);

    expect(await WorkoutTodayRepository.upcoming(date)).toEqual([
      expect.objectContaining({ planId: plan.id, template }),
    ]);
    expect((await template.startWorkout()).planId).toBe(plan.id);
  });

  it('returns empty when every template in the rotating plan is archived or deleted', async () => {
    const a = await createTemplate('A', { isArchived: true });
    const b = await createTemplate('B', { deletedAt: BASE_TIME });
    const plan = await createRotatingPlan([a, b]);
    await logCompletedWorkout(plan.id, a.id, BASE_TIME + 1000);

    const upcoming = await WorkoutTodayRepository.upcoming(new Date(2026, 10, 11, 9, 0));
    expect(upcoming).toEqual([]);
  });
});
