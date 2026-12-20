import { database } from '@/database/database-instance';
import { WorkoutPlanRepository } from '@/database/repositories/WorkoutPlanRepository';
import { WorkoutPlanService } from '@/database/services/WorkoutPlanService';

import { createMockWorkoutPlan, createMockWorkoutPlanTemplate } from './helpers';

jest.mock('@nozbe/watermelondb', () => ({
  Q: {
    where: jest.fn((field: string, value: unknown) => ({ field, value })),
    eq: jest.fn((value: unknown) => value),
    oneOf: jest.fn((value: unknown) => value),
  },
}));

jest.mock('@/database/database-instance', () => ({
  database: {
    get: jest.fn(),
    write: jest.fn(async (callback) => callback()),
    batch: jest.fn().mockResolvedValue(undefined),
  },
}));

jest.mock('@/database/repositories/WorkoutPlanRepository', () => ({
  WorkoutPlanRepository: {
    getAll: jest.fn(),
    getAllMemberships: jest.fn(),
    getMembershipsForPlan: jest.fn(),
    getMembershipsForTemplate: jest.fn(),
  },
}));

const mockDatabase = database as jest.Mocked<typeof database>;
const mockRepository = WorkoutPlanRepository as jest.Mocked<typeof WorkoutPlanRepository>;

function prepareCollection(records: any[], queryResult: any[] = []) {
  return {
    prepareCreate: jest.fn((callback) => {
      const record: any = { id: `prepared-${records.length + 1}` };
      callback(record);
      records.push(record);
      return record;
    }),
    query: jest.fn().mockReturnValue({ fetch: jest.fn().mockResolvedValue(queryResult) }),
  };
}

function createMockSchedule(overrides: Partial<any> = {}) {
  const schedule: any = {
    id: 'schedule-1',
    templateId: 'template-1',
    dayOfWeek: 'Monday',
    deletedAt: null,
    prepareUpdate: jest.fn((callback: (record: any) => void) => {
      callback(schedule);
      return schedule;
    }),
    ...overrides,
  };
  return schedule;
}

function mockCollections(options: {
  findPlan?: any;
  livePlans?: any[];
  memberships?: any[];
  membershipRecords?: any[];
  schedules?: any[];
}) {
  const membershipRecords = options.membershipRecords ?? [];
  return mockDatabase.get.mockImplementation((table: string) => {
    if (table === 'workout_plans') {
      return {
        ...prepareCollection([], options.livePlans ?? []),
        find: jest.fn().mockResolvedValue(options.findPlan),
      } as any;
    }
    if (table === 'workout_plan_templates') {
      return prepareCollection(membershipRecords, options.memberships ?? []) as any;
    }
    if (table === 'schedules') {
      return prepareCollection([], options.schedules ?? []) as any;
    }
    throw new Error(`Unexpected collection ${table}`);
  });
}

describe('WorkoutPlanService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('createPlan', () => {
    it('creates the plan and all memberships in one writer and batch', async () => {
      const preparedPlans: any[] = [];
      const preparedMemberships: any[] = [];
      mockDatabase.get.mockImplementation((table: string) => {
        if (table === 'workout_plans') {
          return prepareCollection(preparedPlans) as any;
        }
        if (table === 'schedules') {
          return prepareCollection([]) as any;
        }
        return prepareCollection(preparedMemberships) as any;
      });

      const result = await WorkoutPlanService.createPlan({
        name: ' PPL ',
        cycleType: 'weekly',
        memberships: [
          { templateId: 'push', weekDays: [3, 0, 0] },
          { templateId: 'pull', weekDays: [2] },
        ],
      });

      expect(mockDatabase.write).toHaveBeenCalledTimes(1);
      expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
      expect(preparedPlans[0]).toMatchObject({ name: 'PPL', cycleType: 'weekly' });
      expect(preparedMemberships).toEqual([
        expect.objectContaining({
          planId: result.id,
          templateId: 'push',
          weekDays: [0, 3],
          position: 0,
        }),
        expect.objectContaining({
          planId: result.id,
          templateId: 'pull',
          weekDays: [2],
          position: 1,
        }),
      ]);
    });

    it('retires the standalone schedules of every workout it files', async () => {
      const schedule = createMockSchedule({ templateId: 'push' });
      mockCollections({ schedules: [schedule] });

      await WorkoutPlanService.createPlan({
        name: 'PPL',
        memberships: [{ templateId: 'push' }],
      });

      expect(schedule.deletedAt).toEqual(expect.any(Number));
      expect(mockDatabase.batch).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        schedule
      );
    });
  });

  describe('savePlan', () => {
    it('saves plan fields and membership changes in one writer and batch', async () => {
      const plan = createMockWorkoutPlan({ name: 'Old', cycleType: 'weekly' });
      const removed = createMockWorkoutPlanTemplate({ templateId: 'old', weekDays: [1] });
      const created: any[] = [];
      mockRepository.getMembershipsForPlan.mockReturnValue({
        fetch: jest.fn().mockResolvedValue([removed]),
      } as any);
      mockCollections({ findPlan: plan, membershipRecords: created });

      await WorkoutPlanService.savePlan('plan-1', { name: ' Updated ', cycleType: 'rotating' }, [
        { templateId: 'new', weekDays: [0, 4] },
      ]);

      expect(mockDatabase.write).toHaveBeenCalledTimes(1);
      expect(mockRepository.getMembershipsForPlan).toHaveBeenCalledWith('plan-1');
      expect(plan).toMatchObject({ name: 'Updated', cycleType: 'rotating' });
      expect(created[0]).toMatchObject({
        planId: 'plan-1',
        templateId: 'new',
        weekDays: undefined,
        position: 0,
      });
      expect(removed.deletedAt).toEqual(expect.any(Number));
      expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
      expect(mockDatabase.batch).toHaveBeenCalledWith(plan, created[0], removed);
    });

    it('diffs add, remove and changed rows while skipping unchanged memberships', async () => {
      const unchanged = createMockWorkoutPlanTemplate({
        templateId: 'push',
        weekDays: [0],
        position: 0,
      });
      const removed = createMockWorkoutPlanTemplate({ templateId: 'pull', position: 1 });
      const changed = createMockWorkoutPlanTemplate({
        templateId: 'legs',
        weekDays: [4],
        position: 2,
      });
      const created: any[] = [];
      const plan = createMockWorkoutPlan();
      mockRepository.getMembershipsForPlan.mockReturnValue({
        fetch: jest.fn().mockResolvedValue([unchanged, removed, changed]),
      } as any);
      mockCollections({ findPlan: plan, membershipRecords: created });

      await WorkoutPlanService.savePlan('plan-1', {}, [
        { templateId: 'push', weekDays: [0], position: 0 },
        { templateId: 'legs', weekDays: [2], position: 1 },
        { templateId: 'cardio', weekDays: [5], position: 2 },
      ]);

      expect(unchanged.prepareUpdate).not.toHaveBeenCalled();
      expect(removed.deletedAt).toEqual(expect.any(Number));
      expect(changed).toMatchObject({ weekDays: [2], position: 1 });
      expect(created[0]).toMatchObject({ templateId: 'cardio', weekDays: [5], position: 2 });
      expect(mockDatabase.batch).toHaveBeenCalledWith(plan, changed, created[0], removed);
    });

    it('reads the current membership set only after entering the writer', async () => {
      const events: string[] = [];
      mockDatabase.write.mockImplementation(async (callback) => {
        events.push('writer');
        return callback();
      });
      mockRepository.getMembershipsForPlan.mockImplementation(() => {
        events.push('membership-read');
        return { fetch: jest.fn().mockResolvedValue([]) } as any;
      });
      mockCollections({ findPlan: createMockWorkoutPlan() });

      await WorkoutPlanService.savePlan('plan-1', {}, []);

      expect(events).toEqual(['writer', 'membership-read']);
    });

    it('never persists weekdays for a rotating plan', async () => {
      const created: any[] = [];
      mockRepository.getMembershipsForPlan.mockReturnValue({
        fetch: jest.fn().mockResolvedValue([]),
      } as any);
      mockCollections({
        findPlan: createMockWorkoutPlan({ cycleType: 'rotating' }),
        membershipRecords: created,
      });

      await WorkoutPlanService.savePlan('plan-1', {}, [{ templateId: 'push', weekDays: [0, 3] }]);

      expect(created[0].weekDays).toBeUndefined();
    });

    it('clears existing weekdays when a plan changes from weekly to rotating', async () => {
      const plan = createMockWorkoutPlan({ cycleType: 'weekly' });
      const membership = createMockWorkoutPlanTemplate({ templateId: 'push', weekDays: [0, 3] });
      mockRepository.getMembershipsForPlan.mockReturnValue({
        fetch: jest.fn().mockResolvedValue([membership]),
      } as any);
      mockCollections({ findPlan: plan, membershipRecords: [] });

      await WorkoutPlanService.savePlan('plan-1', { cycleType: 'rotating' }, [
        { templateId: 'push', weekDays: [0, 3] },
      ]);

      expect(plan.cycleType).toBe('rotating');
      expect(membership.weekDays).toBeUndefined();
      expect(mockDatabase.batch).toHaveBeenCalledWith(plan, membership);
    });

    it('does not retire standalone schedules when saving an archived plan', async () => {
      const schedule = createMockSchedule({ templateId: 'push' });
      mockRepository.getMembershipsForPlan.mockReturnValue({
        fetch: jest.fn().mockResolvedValue([]),
      } as any);
      mockCollections({
        findPlan: createMockWorkoutPlan({ archivedAt: 123 }),
        schedules: [schedule],
      });

      await WorkoutPlanService.savePlan('plan-1', {}, [{ templateId: 'push' }]);

      expect(schedule.prepareUpdate).not.toHaveBeenCalled();
      expect(mockDatabase.get).not.toHaveBeenCalledWith('schedules');
    });

    it('retires standalone schedules for the workouts it keeps filed', async () => {
      const schedule = createMockSchedule({ templateId: 'push' });
      mockRepository.getMembershipsForPlan.mockReturnValue({
        fetch: jest.fn().mockResolvedValue([]),
      } as any);
      mockCollections({ findPlan: createMockWorkoutPlan(), schedules: [schedule] });

      await WorkoutPlanService.savePlan('plan-1', {}, [{ templateId: 'push' }]);

      expect(schedule.deletedAt).toEqual(expect.any(Number));
    });
  });

  it('exposes no way to change plan fields and membership separately', () => {
    expect(WorkoutPlanService).not.toHaveProperty('updatePlan');
    expect(WorkoutPlanService).not.toHaveProperty('setPlanMemberships');
  });

  describe('setArchived', () => {
    it('updates only the plan, without touching its workouts, schedule, or history', async () => {
      const plan = createMockWorkoutPlan();
      mockCollections({ findPlan: plan });

      await WorkoutPlanService.setArchived('plan-1', true);
      expect(plan).toMatchObject({ archivedAt: expect.any(Number), deletedAt: null });
      expect(plan).toMatchObject({ archivedAt: plan.updatedAt });

      await WorkoutPlanService.setArchived('plan-1', false);
      expect(plan).toMatchObject({ archivedAt: undefined });
      expect(mockDatabase.batch.mock.calls).toEqual([[plan], [plan]]);
      expect(mockDatabase.get.mock.calls).toEqual([['workout_plans'], ['workout_plans']]);
      expect(plan.memberships.fetch).not.toHaveBeenCalled();
      expect(plan.markAsDeleted).not.toHaveBeenCalled();
    });

    it('does not rewrite an already archived or deleted plan', async () => {
      mockCollections({ findPlan: createMockWorkoutPlan({ archivedAt: 123 }) });
      await WorkoutPlanService.setArchived('plan-1', true);
      mockCollections({ findPlan: createMockWorkoutPlan({ deletedAt: 123 }) });
      await WorkoutPlanService.setArchived('plan-1', true);
      expect(mockDatabase.batch).not.toHaveBeenCalled();
    });
  });

  it('deletes only the plan, whose model writer cascades to its memberships', async () => {
    const plan = createMockWorkoutPlan();
    mockCollections({ findPlan: plan });

    await WorkoutPlanService.deletePlan('plan-1');

    expect(mockDatabase.get).toHaveBeenCalledTimes(1);
    expect(mockDatabase.get).toHaveBeenCalledWith('workout_plans');
    expect(plan.markAsDeleted).toHaveBeenCalledTimes(1);
    expect(mockDatabase.get).not.toHaveBeenCalledWith('workout_templates');
    expect(mockDatabase.get).not.toHaveBeenCalledWith('schedules');
  });

  describe('prepareSyncTemplateMemberships', () => {
    it('prepares plan additions and removals without opening a nested writer', async () => {
      const removed = createMockWorkoutPlanTemplate({ planId: 'old-plan' });
      const preparedMemberships: any[] = [];
      mockRepository.getMembershipsForTemplate.mockReturnValue({
        fetch: jest.fn().mockResolvedValue([removed]),
      } as any);
      mockCollections({
        livePlans: [createMockWorkoutPlan({ id: 'new-plan' })],
        membershipRecords: preparedMemberships,
      });

      const { activePlanIds, records } = await WorkoutPlanService.prepareSyncTemplateMemberships(
        'template-1',
        ['new-plan'],
        123
      );

      expect(removed.deletedAt).toBe(123);
      expect(preparedMemberships[0]).toMatchObject({
        planId: 'new-plan',
        templateId: 'template-1',
        weekDays: undefined,
        position: 0,
      });
      expect(records).toEqual([removed, preparedMemberships[0]]);
      expect(activePlanIds).toEqual(['new-plan']);
      expect(mockDatabase.write).not.toHaveBeenCalled();
    });

    it('preserves archived memberships even when no active plan is selected', async () => {
      const archived = createMockWorkoutPlanTemplate({ planId: 'archived-plan', weekDays: [1] });
      mockRepository.getMembershipsForTemplate.mockReturnValue({
        fetch: jest.fn().mockResolvedValue([archived]),
      } as any);
      mockCollections({
        livePlans: [createMockWorkoutPlan({ id: 'archived-plan', archivedAt: 123 })],
      });

      await expect(
        WorkoutPlanService.prepareSyncTemplateMemberships('template-1', [], 456)
      ).resolves.toEqual({ activePlanIds: [], records: [] });
      expect(archived.prepareUpdate).not.toHaveBeenCalled();
      expect(archived).toMatchObject({ planId: 'archived-plan', weekDays: [1], deletedAt: null });
      expect(mockDatabase.get).not.toHaveBeenCalledWith('schedules');
    });

    it('opens no writer and touches no schedules when the template stays unplanned', async () => {
      mockRepository.getMembershipsForTemplate.mockReturnValue({
        fetch: jest.fn().mockResolvedValue([]),
      } as any);
      mockCollections({});

      const { activePlanIds, records } = await WorkoutPlanService.prepareSyncTemplateMemberships(
        'template-1',
        [],
        123
      );

      expect(records).toEqual([]);
      expect(activePlanIds).toEqual([]);
      expect(mockDatabase.write).not.toHaveBeenCalled();
      expect(mockDatabase.get).not.toHaveBeenCalledWith('schedules');
    });

    it('omits plan ids whose plan is deleted or missing from the resolved membership set', async () => {
      mockRepository.getMembershipsForTemplate.mockReturnValue({
        fetch: jest.fn().mockResolvedValue([]),
      } as any);
      mockCollections({ livePlans: [] });

      const { activePlanIds, records } = await WorkoutPlanService.prepareSyncTemplateMemberships(
        'template-1',
        ['deleted-plan'],
        123
      );

      expect(activePlanIds).toEqual([]);
      expect(records).toEqual([]);
    });

    it('retires an EXISTING membership whose plan no longer exists', async () => {
      const orphan = createMockWorkoutPlanTemplate({ planId: 'deleted-plan' });
      mockRepository.getMembershipsForTemplate.mockReturnValue({
        fetch: jest.fn().mockResolvedValue([orphan]),
      } as any);
      mockCollections({ livePlans: [] });

      const { activePlanIds, records } = await WorkoutPlanService.prepareSyncTemplateMemberships(
        'template-1',
        ['deleted-plan'],
        123
      );

      expect(activePlanIds).toEqual([]);
      expect(records).toEqual([orphan]);
      expect(orphan.deletedAt).toBe(123);
    });

    it('retires the template standalone schedules once it belongs to a plan', async () => {
      const schedule = createMockSchedule({ templateId: 'template-1' });
      mockRepository.getMembershipsForTemplate.mockReturnValue({
        fetch: jest.fn().mockResolvedValue([]),
      } as any);
      mockCollections({
        livePlans: [createMockWorkoutPlan({ id: 'new-plan' })],
        schedules: [schedule],
      });

      const { records } = await WorkoutPlanService.prepareSyncTemplateMemberships(
        'template-1',
        ['new-plan'],
        123
      );

      expect(records).toContain(schedule);
      expect(schedule.deletedAt).toBe(123);
    });
  });

  describe('getActivePlanIdsForTemplate', () => {
    it('excludes archived plans from automatic workout ownership', async () => {
      mockRepository.getMembershipsForTemplate.mockReturnValue({
        fetch: jest
          .fn()
          .mockResolvedValue([
            createMockWorkoutPlanTemplate({ planId: 'active-plan' }),
            createMockWorkoutPlanTemplate({ planId: 'archived-plan' }),
          ]),
      } as any);
      mockCollections({
        livePlans: [
          createMockWorkoutPlan({ id: 'active-plan' }),
          createMockWorkoutPlan({ id: 'archived-plan', archivedAt: 123 }),
        ],
      });

      await expect(WorkoutPlanService.getActivePlanIdsForTemplate('template-1')).resolves.toEqual([
        'active-plan',
      ]);
    });

    it('ignores memberships pointing at a plan that no longer exists', async () => {
      mockRepository.getMembershipsForTemplate.mockReturnValue({
        fetch: jest
          .fn()
          .mockResolvedValue([
            createMockWorkoutPlanTemplate({ planId: 'live-plan' }),
            createMockWorkoutPlanTemplate({ planId: 'dead-plan' }),
          ]),
      } as any);
      mockCollections({ livePlans: [createMockWorkoutPlan({ id: 'live-plan' })] });

      await expect(WorkoutPlanService.getActivePlanIdsForTemplate('template-1')).resolves.toEqual([
        'live-plan',
      ]);
    });
  });
});
