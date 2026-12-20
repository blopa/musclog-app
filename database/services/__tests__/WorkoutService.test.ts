import { Q } from '@nozbe/watermelondb';
import i18n from '@/lang/lang';

import { database } from '@/database/database-instance';
import { WorkoutAnalytics } from '@/database/services/WorkoutAnalytics';
import { WorkoutProgressionService } from '@/database/services/WorkoutProgressionService';
import { ActiveWorkoutExistsError, WorkoutService } from '@/database/services/WorkoutService';
import {
  clearActiveWorkoutLogId,
  getActiveWorkoutLogId,
  setActiveWorkoutLogId,
} from '@/utils/activeWorkoutStorage';

import {
  createMockExercise,
  createMockSchedule,
  createMockWorkoutLog,
  createMockWorkoutLogExercise,
  createMockWorkoutLogSet,
  createMockWorkoutTemplate,
} from './helpers';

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

jest.mock('../WorkoutAnalytics', () => ({
  WorkoutAnalytics: {
    detectPersonalRecords: jest.fn(),
    calculateMuscleGroupVolume: jest.fn(),
  },
}));

jest.mock('@/utils/activeWorkoutStorage', () => ({
  clearActiveWorkoutLogId: jest.fn().mockResolvedValue(undefined),
  getActiveWorkoutLogId: jest.fn().mockResolvedValue(null),
  setActiveWorkoutLogId: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../UserMetricService', () => ({
  UserMetricService: {
    getLatest: jest.fn().mockResolvedValue(null),
    getLatestWeightKg: jest.fn().mockResolvedValue(null),
    getLatestHeightCm: jest.fn().mockResolvedValue(null),
    getUserBodyWeightKgForVolume: jest.fn().mockResolvedValue(0),
  },
}));

jest.mock('@/services/healthConnectWorkout', () => ({
  writeWorkoutToHealthConnect: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../UserService', () => ({
  UserService: {
    getCurrentUser: jest.fn().mockResolvedValue(null),
  },
}));

const mockDatabase = database as jest.Mocked<typeof database>;
const { __callWriter: mockCallWriter } = jest.requireMock('../../database-instance') as {
  __callWriter: jest.Mock;
};
const mockWorkoutAnalytics = WorkoutAnalytics as jest.Mocked<typeof WorkoutAnalytics>;
const mockGetActiveWorkoutLogId = getActiveWorkoutLogId as jest.MockedFunction<
  typeof getActiveWorkoutLogId
>;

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

describe('WorkoutService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDatabase.get.mockReset();
    mockGetActiveWorkoutLogId.mockReset();
    mockGetActiveWorkoutLogId.mockResolvedValue(null);
    mockDatabase.get.mockReturnValue(collection() as any);
  });

  describe('duplicateWorkoutLog', () => {
    it('uses the active language for the copied name', async () => {
      const original = createMockWorkoutLog({ workoutName: 'Training' });
      const copied = createMockWorkoutLog({ id: 'copy' });
      mockDatabase.get.mockImplementation((table: string) =>
        table === 'workout_logs'
          ? ({
              find: jest.fn().mockResolvedValue(original),
              prepareCreate: jest.fn((build: (record: any) => void) => {
                build(copied);
                return copied;
              }),
            } as any)
          : (collection() as any)
      );
      const previousLanguage = i18n.language;
      try {
        await i18n.changeLanguage('fr-FR');
        expect((await WorkoutService.duplicateWorkoutLog('original')).workoutName).toBe(
          'Training (Copie)'
        );
      } finally {
        await i18n.changeLanguage(previousLanguage);
      }
    });
  });

  describe('startWorkoutFromTemplate', () => {
    it('should create workout from template successfully', async () => {
      const mockTemplate = createMockWorkoutTemplate({
        id: 'template-1',
        deletedAt: null,
        startWorkout: jest.fn().mockResolvedValue(createMockWorkoutLog()),
      });

      mockDatabase.get.mockReturnValue(
        collection({ find: jest.fn().mockResolvedValue(mockTemplate) }) as any
      );

      const result = await WorkoutService.startWorkoutFromTemplate('template-1');

      expect(mockDatabase.get).toHaveBeenCalledWith('workout_templates');
      expect(mockTemplate.startWorkout).toHaveBeenCalled();
      expect(result).toBeDefined();
    });

    it('threads the selected plan context into the workout log creation', async () => {
      const mockTemplate = createMockWorkoutTemplate({
        id: 'template-1',
        deletedAt: null,
        startWorkout: jest.fn().mockResolvedValue(createMockWorkoutLog()),
      });
      mockDatabase.get.mockReturnValue(
        collection({ find: jest.fn().mockResolvedValue(mockTemplate) }) as any
      );

      await WorkoutService.startWorkoutFromTemplate('template-1', 'plan-1');

      expect(mockTemplate.startWorkout).toHaveBeenCalledWith('plan-1', undefined);
    });

    it('passes quick-session options without changing the normal start path', async () => {
      const mockTemplate = createMockWorkoutTemplate({
        id: 'template-1',
        deletedAt: null,
        startWorkout: jest.fn().mockResolvedValue(createMockWorkoutLog()),
      });
      mockDatabase.get.mockReturnValue(
        collection({ find: jest.fn().mockResolvedValue(mockTemplate) }) as any
      );
      const options = { quickComebackName: 'Quick: Full body' };

      await WorkoutService.startWorkoutFromTemplate('template-1', 'plan-1', options);

      expect(mockTemplate.startWorkout).toHaveBeenCalledWith('plan-1', options);
    });

    it('should throw error when template is deleted', async () => {
      const mockTemplate = createMockWorkoutTemplate({
        id: 'template-1',
        deletedAt: Date.now(),
      });

      mockDatabase.get.mockReturnValue(
        collection({ find: jest.fn().mockResolvedValue(mockTemplate) }) as any
      );

      await expect(WorkoutService.startWorkoutFromTemplate('template-1')).rejects.toThrow(
        'Cannot start workout from a deleted template'
      );
    });

    it('should throw error when active workout exists', async () => {
      const mockTemplate = createMockWorkoutTemplate({
        id: 'template-1',
        deletedAt: null,
      });

      const activeWorkout = createMockWorkoutLog({
        id: 'workout-active',
        completedAt: null,
        deletedAt: null,
      });

      mockGetActiveWorkoutLogId.mockResolvedValue('workout-active');

      mockDatabase.get.mockImplementation(
        (table: string) =>
          collection({
            find: jest
              .fn()
              .mockResolvedValue(table === 'workout_templates' ? mockTemplate : activeWorkout),
          }) as any
      );

      const attempt = WorkoutService.startWorkoutFromTemplate('template-1');
      await expect(attempt).rejects.toBeInstanceOf(ActiveWorkoutExistsError);
      await expect(attempt).rejects.toThrow(
        'There is already an active workout. Please complete it first.'
      );
      expect(mockTemplate.startWorkout).not.toHaveBeenCalled();
      expect(clearActiveWorkoutLogId).not.toHaveBeenCalled();
    });

    it('should handle template not found error', async () => {
      mockDatabase.get.mockReturnValue({
        find: jest.fn().mockRejectedValue(new Error('Template not found')),
      } as any);

      await expect(WorkoutService.startWorkoutFromTemplate('template-1')).rejects.toThrow(
        'Failed to start workout'
      );
    });

    it('should wrap errors with descriptive messages', async () => {
      const mockTemplate = createMockWorkoutTemplate({
        id: 'template-1',
        deletedAt: null,
        startWorkout: jest.fn().mockRejectedValue(new Error('Database error')),
      });

      mockDatabase.get.mockReturnValue(
        collection({ find: jest.fn().mockResolvedValue(mockTemplate) }) as any
      );

      await expect(WorkoutService.startWorkoutFromTemplate('template-1')).rejects.toThrow(
        'Failed to start workout: Database error'
      );
    });

    it('should handle non-Error type exceptions', async () => {
      const mockTemplate = createMockWorkoutTemplate({
        id: 'template-1',
        deletedAt: null,
        startWorkout: jest.fn().mockRejectedValue('String error'),
      });

      mockDatabase.get.mockReturnValue(
        collection({ find: jest.fn().mockResolvedValue(mockTemplate) }) as any
      );

      await expect(WorkoutService.startWorkoutFromTemplate('template-1')).rejects.toThrow(
        'Failed to start workout: Unknown error'
      );
    });

    it('should handle non-Error type exceptions from find', async () => {
      mockDatabase.get.mockReturnValue(
        collection({ find: jest.fn().mockRejectedValue('String error from find') }) as any
      );

      await expect(WorkoutService.startWorkoutFromTemplate('template-1')).rejects.toThrow(
        'Failed to start workout: Unknown error'
      );
    });

    it('should handle non-Error type exceptions from the active-workout lookup', async () => {
      const mockTemplate = createMockWorkoutTemplate({
        id: 'template-1',
        deletedAt: null,
        startWorkout: jest.fn().mockResolvedValue(createMockWorkoutLog()),
      });

      mockGetActiveWorkoutLogId.mockRejectedValue('String error from getActiveWorkoutLogId');

      mockDatabase.get.mockReturnValue(
        collection({ find: jest.fn().mockResolvedValue(mockTemplate) }) as any
      );

      await expect(WorkoutService.startWorkoutFromTemplate('template-1')).rejects.toThrow(
        'Failed to start workout: Unknown error'
      );
    });
  });

  describe('startFreeWorkout', () => {
    it('refuses while another workout is still open, keeping it active', async () => {
      const activeWorkout = createMockWorkoutLog({
        id: 'workout-active',
        completedAt: null,
        deletedAt: null,
      });
      mockGetActiveWorkoutLogId.mockResolvedValue('workout-active');
      mockDatabase.get.mockReturnValue(
        collection({ find: jest.fn().mockResolvedValue(activeWorkout) }) as any
      );

      await expect(WorkoutService.startFreeWorkout('Free')).rejects.toBeInstanceOf(
        ActiveWorkoutExistsError
      );
      expect(clearActiveWorkoutLogId).not.toHaveBeenCalled();
      expect(mockDatabase.write).not.toHaveBeenCalled();
      expect(setActiveWorkoutLogId).not.toHaveBeenCalled();
    });

    it('starts when the stored active workout was already completed', async () => {
      const finished = createMockWorkoutLog({
        id: 'workout-done',
        completedAt: Date.now(),
        deletedAt: null,
      });
      const created = createMockWorkoutLog({ id: 'workout-new' });
      mockGetActiveWorkoutLogId.mockResolvedValue('workout-done');
      mockDatabase.get.mockReturnValue({
        ...collection({ find: jest.fn().mockResolvedValue(finished) }),
        create: jest.fn().mockResolvedValue(created),
      } as any);

      await expect(WorkoutService.startFreeWorkout('Free')).resolves.toBe(created);
      expect(clearActiveWorkoutLogId).toHaveBeenCalled();
      expect(setActiveWorkoutLogId).toHaveBeenCalledWith('workout-new');
    });

    it('starts when the stored active workout no longer exists', async () => {
      const created = createMockWorkoutLog({ id: 'workout-new' });
      mockGetActiveWorkoutLogId.mockResolvedValue('workout-gone');
      mockDatabase.get.mockReturnValue({
        ...collection({ find: jest.fn().mockRejectedValue(new Error('not found')) }),
        create: jest.fn().mockResolvedValue(created),
      } as any);

      await expect(WorkoutService.startFreeWorkout('Free')).resolves.toBe(created);
      expect(clearActiveWorkoutLogId).toHaveBeenCalled();
      expect(setActiveWorkoutLogId).toHaveBeenCalledWith('workout-new');
    });
  });

  describe('getActiveWorkout', () => {
    it('should return active workout when exists', async () => {
      const activeWorkout = createMockWorkoutLog({
        id: 'workout-1',
        completedAt: null,
        deletedAt: null,
      });

      mockGetActiveWorkoutLogId.mockResolvedValue('workout-1');
      mockDatabase.get.mockReturnValue(
        collection({ find: jest.fn().mockResolvedValue(activeWorkout) }) as any
      );

      const result = await WorkoutService.getActiveWorkout();

      expect(result).toBe(activeWorkout);
      expect(mockDatabase.get).toHaveBeenCalledWith('workout_logs');
    });

    it('should return null when no active workout', async () => {
      mockGetActiveWorkoutLogId.mockResolvedValue(null);

      const result = await WorkoutService.getActiveWorkout();

      expect(result).toBeNull();
    });

    it('should return the stored workout even when other workouts are still open', async () => {
      const storedWorkout = createMockWorkoutLog({
        id: 'workout-2',
        completedAt: null,
        startedAt: Date.now(),
      });

      mockGetActiveWorkoutLogId.mockResolvedValue('workout-2');
      mockDatabase.get.mockReturnValue(
        collection({
          find: jest.fn(async (id: string) => {
            if (id !== 'workout-2') {
              throw new Error(`Unexpected lookup for ${id}`);
            }
            return storedWorkout;
          }),
        }) as any
      );

      const result = await WorkoutService.getActiveWorkout();

      expect(result).toBe(storedWorkout);
    });

    it('should filter out completed and deleted workouts', async () => {
      const completedWorkout = createMockWorkoutLog({
        id: 'workout-1',
        completedAt: Date.now(),
      });

      mockGetActiveWorkoutLogId.mockResolvedValue('workout-1');
      mockDatabase.get.mockReturnValue(
        collection({ find: jest.fn().mockResolvedValue(completedWorkout) }) as any
      );

      const result = await WorkoutService.getActiveWorkout();

      expect(result).toBeNull();
    });
  });

  describe('getWorkoutHistory', () => {
    it('should return completed workouts ordered by started_at desc', async () => {
      const workout1 = createMockWorkoutLog({
        id: 'workout-1',
        startedAt: Date.now() - 1000,
        completedAt: Date.now() - 500,
      });

      const workout2 = createMockWorkoutLog({
        id: 'workout-2',
        startedAt: Date.now(),
        completedAt: Date.now() + 500,
      });

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([workout2, workout1]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockQuery),
      } as any);

      const result = await WorkoutService.getWorkoutHistory();

      expect(result).toEqual([workout2, workout1]);
    });

    it('should filter by timeframe when provided', async () => {
      const workout = createMockWorkoutLog({
        startedAt: Date.now() - 1000,
        completedAt: Date.now() - 500,
      });

      const timeframe = {
        startDate: Date.now() - 2000,
        endDate: Date.now(),
      };

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([workout]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockQuery),
      } as any);

      const result = await WorkoutService.getWorkoutHistory(timeframe);

      expect(result).toEqual([workout]);
    });

    it('should respect limit parameter', async () => {
      const workout1 = createMockWorkoutLog({
        startedAt: Date.now() - 1000,
        completedAt: Date.now() - 500,
      });

      const workout2 = createMockWorkoutLog({
        startedAt: Date.now(),
        completedAt: Date.now() + 500,
      });

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([workout2]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockQuery),
      } as any);

      const result = await WorkoutService.getWorkoutHistory(undefined, 1);

      expect(result).toEqual([workout2]);
    });

    it('should respect offset parameter with limit', async () => {
      const workout1 = createMockWorkoutLog({
        startedAt: Date.now() - 1000,
        completedAt: Date.now() - 500,
      });

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([workout1]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockQuery),
      } as any);

      const result = await WorkoutService.getWorkoutHistory(undefined, 10, 5);

      expect(mockQuery.extend).toHaveBeenCalled();
    });

    it('should not add a template clause without templateId', async () => {
      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockQuery),
      } as any);

      await WorkoutService.getWorkoutHistory(undefined, 10);

      expect(mockQuery.extend).not.toHaveBeenCalledWith(Q.where('template_id', expect.anything()));
    });

    it('should filter out deleted workouts', async () => {
      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockQuery),
      } as any);

      const result = await WorkoutService.getWorkoutHistory();

      expect(result).toEqual([]);
    });

    it('should return empty array when no workouts', async () => {
      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockQuery),
      } as any);

      const result = await WorkoutService.getWorkoutHistory();

      expect(result).toEqual([]);
    });
  });

  describe('getUpcomingScheduledWorkouts', () => {
    it('should return templates for correct day of week', async () => {
      const date = new Date('2024-01-15');
      const schedule = createMockSchedule({
        templateId: 'template-1',
        dayOfWeek: 'Monday',
      });

      const template = createMockWorkoutTemplate({
        id: 'template-1',
        deletedAt: null,
      });

      installTables({
        workout_plans: [],
        workout_plan_templates: [],
        schedules: [schedule],
        workout_templates: [template],
      });

      const result = await WorkoutService.getUpcomingScheduledWorkouts(date);

      expect(result).toEqual([template]);
      expect(Q.where).toHaveBeenCalledWith('deleted_at', null);
    });

    it('should return empty array when no schedules for day', async () => {
      const date = new Date('2024-01-15');

      installTables({ workout_plans: [], workout_plan_templates: [], schedules: [] });

      const result = await WorkoutService.getUpcomingScheduledWorkouts(date);

      expect(result).toEqual([]);
    });

    it('uses weekly membership days and ignores a planned template standalone schedule', async () => {
      const date = new Date('2024-01-15');
      const template = createMockWorkoutTemplate({ id: 'template-1', deletedAt: null });
      installTables({
        workout_plans: [{ id: 'plan-1', cycleType: 'weekly' }],
        workout_plan_templates: [{ planId: 'plan-1', templateId: 'template-1', weekDays: [0] }],
        schedules: [createMockSchedule({ templateId: 'template-1', dayOfWeek: 'Friday' })],
        workout_templates: [template],
      });

      const result = await WorkoutService.getUpcomingScheduledWorkouts(date);

      expect(result).toEqual([template]);
    });

    it('excludes rotating members and reactivates standalone rows after unfiling', async () => {
      const date = new Date('2024-01-19');
      const template = createMockWorkoutTemplate({ id: 'template-1', deletedAt: null });
      installTables({
        workout_plans: [{ id: 'rotation', cycleType: 'rotating' }],
        workout_plan_templates: [{ planId: 'rotation', templateId: 'template-1', position: 0 }],
        schedules: [createMockSchedule({ templateId: 'template-1', dayOfWeek: 'Friday' })],
        workout_templates: [template],
      });

      expect(await WorkoutService.getUpcomingScheduledWorkouts(date)).toEqual([]);

      installTables({
        workout_plans: [{ id: 'rotation', cycleType: 'rotating' }],
        workout_plan_templates: [],
        schedules: [createMockSchedule({ templateId: 'template-1', dayOfWeek: 'Friday' })],
        workout_templates: [template],
      });
      expect(await WorkoutService.getUpcomingScheduledWorkouts(date)).toEqual([template]);
    });
  });

  describe('completeWorkout', () => {
    it('should complete workout successfully', async () => {
      const workoutLog = createMockWorkoutLog({
        id: 'workout-1',
        completedAt: null,
        completeWorkout: jest.fn().mockResolvedValue(undefined),
      });

      const completedWorkout = createMockWorkoutLog({
        id: 'workout-1',
        completedAt: Date.now(),
      });

      const personalRecords = [
        {
          exerciseId: 'ex-1',
          exerciseName: 'Bench Press',
          type: 'volume' as const,
          previousBest: { weight: 100, reps: 10, volume: 1000, date: Date.now() },
          newRecord: { weight: 105, reps: 10, volume: 1050 },
        },
      ];

      mockDatabase.get.mockReturnValue(
        collection({
          find: jest.fn().mockResolvedValueOnce(workoutLog).mockResolvedValueOnce(completedWorkout),
        }) as any
      );

      mockWorkoutAnalytics.detectPersonalRecords.mockResolvedValue(personalRecords as any);

      const result = await WorkoutService.completeWorkout('workout-1');

      expect(workoutLog.completeWorkout).toHaveBeenCalled();
      expect(mockWorkoutAnalytics.detectPersonalRecords).toHaveBeenCalledWith(completedWorkout);
      expect(result.workoutLog).toBe(completedWorkout);
      expect(result.personalRecords).toEqual(personalRecords);
    });

    it('should throw error when workout already completed', async () => {
      const workoutLog = createMockWorkoutLog({
        id: 'workout-1',
        completedAt: Date.now(),
      });

      mockDatabase.get.mockReturnValue(
        collection({ find: jest.fn().mockResolvedValue(workoutLog) }) as any
      );

      await expect(WorkoutService.completeWorkout('workout-1')).rejects.toThrow(
        'Workout is already completed'
      );
    });

    it('should handle workout not found error', async () => {
      mockDatabase.get.mockReturnValue(
        collection({ find: jest.fn().mockRejectedValue(new Error('Workout not found')) }) as any
      );

      await expect(WorkoutService.completeWorkout('workout-1')).rejects.toThrow(
        'Failed to complete workout'
      );
    });

    it('should handle non-Error type exceptions', async () => {
      mockDatabase.get.mockReturnValue(
        collection({ find: jest.fn().mockRejectedValue('String error') }) as any
      );

      await expect(WorkoutService.completeWorkout('workout-1')).rejects.toThrow(
        'Failed to complete workout: Unknown error'
      );
    });

    it('should handle non-Error type exceptions from completeWorkout method', async () => {
      const workoutLog = createMockWorkoutLog({
        id: 'workout-1',
        completedAt: null,
        completeWorkout: jest.fn().mockRejectedValue('String error from completeWorkout'),
      });

      mockDatabase.get.mockReturnValue(
        collection({ find: jest.fn().mockResolvedValue(workoutLog) }) as any
      );

      await expect(WorkoutService.completeWorkout('workout-1')).rejects.toThrow(
        'Failed to complete workout: Unknown error'
      );
    });

    it('should handle non-Error type exceptions from detectPersonalRecords', async () => {
      const workoutLog = createMockWorkoutLog({
        id: 'workout-1',
        completedAt: null,
        completeWorkout: jest.fn().mockResolvedValue(undefined),
      });

      const completedWorkout = createMockWorkoutLog({
        id: 'workout-1',
        completedAt: Date.now(),
      });

      mockDatabase.get.mockReturnValue(
        collection({
          find: jest.fn().mockResolvedValueOnce(workoutLog).mockResolvedValueOnce(completedWorkout),
        }) as any
      );

      mockWorkoutAnalytics.detectPersonalRecords.mockRejectedValue(
        'String error from detectPersonalRecords'
      );

      await expect(WorkoutService.completeWorkout('workout-1')).rejects.toThrow(
        'Failed to complete workout: Unknown error'
      );
    });
  });

  describe('getWorkoutStatistics', () => {
    it('should calculate total workouts correctly', async () => {
      const workout1 = createMockWorkoutLog({
        totalVolume: 1000,
      });

      const workout2 = createMockWorkoutLog({
        totalVolume: 2000,
      });

      const timeframe = {
        startDate: Date.now() - 10000,
        endDate: Date.now(),
      };

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([workout1, workout2]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockQuery),
      } as any);

      mockWorkoutAnalytics.calculateMuscleGroupVolume.mockResolvedValue([]);

      const result = await WorkoutService.getWorkoutStatistics(timeframe);

      expect(result.totalWorkouts).toBe(2);
    });

    it('should calculate total volume correctly', async () => {
      const workout1 = createMockWorkoutLog({
        totalVolume: 1000,
      });

      const workout2 = createMockWorkoutLog({
        totalVolume: 2000,
      });

      const timeframe = {
        startDate: Date.now() - 10000,
        endDate: Date.now(),
      };

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([workout1, workout2]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockQuery),
      } as any);

      mockWorkoutAnalytics.calculateMuscleGroupVolume.mockResolvedValue([]);

      const result = await WorkoutService.getWorkoutStatistics(timeframe);

      expect(result.totalVolume).toBe(3000);
    });

    it('should calculate average volume per workout', async () => {
      const workout1 = createMockWorkoutLog({
        totalVolume: 1000,
      });

      const workout2 = createMockWorkoutLog({
        totalVolume: 2000,
      });

      const timeframe = {
        startDate: Date.now() - 10000,
        endDate: Date.now(),
      };

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([workout1, workout2]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockQuery),
      } as any);

      mockWorkoutAnalytics.calculateMuscleGroupVolume.mockResolvedValue([]);

      const result = await WorkoutService.getWorkoutStatistics(timeframe);

      expect(result.averageVolumePerWorkout).toBe(1500);
    });

    it('should call calculateMuscleGroupVolume with correct params', async () => {
      const workouts = [
        createMockWorkoutLog({ totalVolume: 1000 }),
        createMockWorkoutLog({ totalVolume: 2000 }),
      ];

      const timeframe = {
        startDate: Date.now() - 10000,
        endDate: Date.now(),
      };

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue(workouts),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockQuery),
      } as any);

      mockWorkoutAnalytics.calculateMuscleGroupVolume.mockResolvedValue([]);

      await WorkoutService.getWorkoutStatistics(timeframe);

      expect(mockWorkoutAnalytics.calculateMuscleGroupVolume).toHaveBeenCalledWith(
        workouts,
        timeframe
      );
    });

    it('should handle empty workouts array (0 average)', async () => {
      const timeframe = {
        startDate: Date.now() - 10000,
        endDate: Date.now(),
      };

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockQuery),
      } as any);

      mockWorkoutAnalytics.calculateMuscleGroupVolume.mockResolvedValue([]);

      const result = await WorkoutService.getWorkoutStatistics(timeframe);

      expect(result.averageVolumePerWorkout).toBe(0);
    });

    it('should handle workouts with null or undefined totalVolume', async () => {
      const workout1 = createMockWorkoutLog({
        totalVolume: 1000,
      });

      const workout2 = createMockWorkoutLog({
        totalVolume: null,
      });

      const workout3 = createMockWorkoutLog({
        totalVolume: undefined,
      });

      const workout4 = createMockWorkoutLog({
        totalVolume: 0,
      });

      const timeframe = {
        startDate: Date.now() - 10000,
        endDate: Date.now(),
      };

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([workout1, workout2, workout3, workout4]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockQuery),
      } as any);

      mockWorkoutAnalytics.calculateMuscleGroupVolume.mockResolvedValue([]);

      const result = await WorkoutService.getWorkoutStatistics(timeframe);

      expect(result.totalVolume).toBe(1000);
      expect(result.totalWorkouts).toBe(4);
      expect(result.averageVolumePerWorkout).toBe(250);
    });
  });

  describe('updateWorkoutSets', () => {
    it('rejects the complete edit before opening a writer when any set is invalid', async () => {
      await expect(
        WorkoutService.updateWorkoutSets('workout-1', [
          { setId: 'valid-set', difficultyLevel: 8 },
          { setId: 'invalid-set', difficultyLevel: 0 },
        ])
      ).rejects.toThrow('Difficulty level must be between 1 and 10');

      expect(mockDatabase.write).not.toHaveBeenCalled();
      expect(mockDatabase.batch).not.toHaveBeenCalled();
    });

    it('resolves every set before preparing changes, so a lookup failure leaves no partial edit', async () => {
      const firstSet = {
        id: 'set-1',
        logExerciseId: 'log-exercise-1',
        prepareUpdate: jest.fn(),
      };
      const setFind = jest.fn(async (setId: string) => {
        if (setId === firstSet.id) {
          return firstSet;
        }
        throw new Error(`Workout set ${setId} not found`);
      });
      const setFetch = jest.fn(async () => {
        return [firstSet];
      });
      const workoutLog = createMockWorkoutLog({ id: 'workout-1', deletedAt: null });
      const logExercise = createMockWorkoutLogExercise({
        id: 'log-exercise-1',
        workoutLogId: workoutLog.id,
      });

      mockDatabase.get.mockImplementation((table: string) => {
        if (table === 'workout_logs') {
          return collection({ find: jest.fn().mockResolvedValue(workoutLog) }) as never;
        }
        if (table === 'workout_log_exercises') {
          return collection({ fetch: jest.fn().mockResolvedValue([logExercise]) }) as never;
        }
        if (table === 'workout_log_sets') {
          return collection({ find: setFind, fetch: setFetch }) as never;
        }
        return collection() as never;
      });

      await expect(
        WorkoutService.updateWorkoutSets('workout-1', [
          { setId: 'set-1', reps: 10 },
          { setId: 'missing-set', reps: 12 },
        ])
      ).rejects.toThrow('Failed to update workout sets: Workout set missing-set not found');

      expect(firstSet.prepareUpdate).not.toHaveBeenCalled();
      expect(mockDatabase.batch).not.toHaveBeenCalled();
    });

    it('resolves deletions with one query, and a missing id leaves no partial edit', async () => {
      const existingSet = {
        id: 'set-1',
        logExerciseId: 'log-exercise-1',
        prepareUpdate: jest.fn(),
      };
      const setFetch = jest.fn(async () => [existingSet]);
      const workoutLog = createMockWorkoutLog({ id: 'workout-1', deletedAt: null });
      const logExercise = createMockWorkoutLogExercise({
        id: 'log-exercise-1',
        workoutLogId: workoutLog.id,
      });
      const setsCollection = collection({ fetch: setFetch });

      mockDatabase.get.mockImplementation((table: string) => {
        if (table === 'workout_logs') {
          return collection({ find: jest.fn().mockResolvedValue(workoutLog) }) as never;
        }
        if (table === 'workout_log_exercises') {
          return collection({ fetch: jest.fn().mockResolvedValue([logExercise]) }) as never;
        }
        if (table === 'workout_log_sets') {
          return setsCollection as never;
        }
        return collection() as never;
      });

      await expect(
        WorkoutService.updateWorkoutSets('workout-1', [], ['set-1', 'missing-set'])
      ).rejects.toThrow('Failed to update workout sets: Workout set missing-set not found');

      expect(setsCollection.query).toHaveBeenCalledTimes(1);
      expect(setsCollection.find).not.toHaveBeenCalled();
      expect(existingSet.prepareUpdate).not.toHaveBeenCalled();
      expect(mockDatabase.batch).not.toHaveBeenCalled();
    });

    it('persists the recalculated totalVolume onto the workoutLog', async () => {
      let updatedVolume: number | undefined;
      const workoutLog = createMockWorkoutLog({
        id: 'workout-1',
        deletedAt: null,
        totalVolume: 0,
        calculateVolume: jest.fn().mockResolvedValue(1250),
        update: jest.fn((cb: (r: any) => void) => {
          const draft: any = { totalVolume: 0, updatedAt: 0 };
          cb(draft);
          updatedVolume = draft.totalVolume;
          return Promise.resolve();
        }),
      });
      const logExercise = createMockWorkoutLogExercise({
        id: 'log-exercise-1',
        workoutLogId: workoutLog.id,
        exerciseId: 'ex-1',
      });
      const existingSet = createMockWorkoutLogSet({
        id: 'set-1',
        logExerciseId: logExercise.id,
        prepareUpdate: jest.fn((cb: (r: any) => void) => {
          cb({});
          return {};
        }),
      });

      mockDatabase.get.mockImplementation((table: string) => {
        if (table === 'workout_logs') {
          return collection({ find: jest.fn().mockResolvedValue(workoutLog) }) as never;
        }
        if (table === 'workout_log_exercises') {
          return collection({ fetch: jest.fn().mockResolvedValue([logExercise]) }) as never;
        }
        if (table === 'workout_log_sets') {
          return collection({ fetch: jest.fn().mockResolvedValue([existingSet]) }) as never;
        }
        return collection() as never;
      });

      const result = await WorkoutService.updateWorkoutSets('workout-1', [
        { setId: 'set-1', reps: 10, weight: 100 },
      ]);

      expect(result).toEqual({ workoutLogId: 'workout-1', totalVolume: 1250 });
      expect(workoutLog.update).toHaveBeenCalledTimes(1);
      expect(updatedVolume).toBe(1250);
    });

    it('re-estimates caloriesBurned when updating sets of a completed workout', async () => {
      const draft: any = { totalVolume: 0, caloriesBurned: 150, updatedAt: 0 };
      const workoutLog = createMockWorkoutLog({
        id: 'workout-1',
        completedAt: 2000,
        deletedAt: null,
        totalVolume: 500,
        caloriesBurned: 150,
        calculateVolume: jest.fn().mockResolvedValue(1250),
        update: jest.fn((cb: (r: any) => void) => {
          cb(draft);
          return Promise.resolve();
        }),
      });
      const logExercise = createMockWorkoutLogExercise({
        id: 'log-exercise-1',
        workoutLogId: workoutLog.id,
        exerciseId: 'ex-1',
      });
      const existingSet = createMockWorkoutLogSet({
        id: 'set-1',
        logExerciseId: logExercise.id,
        prepareUpdate: jest.fn((cb: (r: any) => void) => {
          cb({});
          return {};
        }),
      });

      installTables({
        workout_logs: { find: jest.fn().mockResolvedValue(workoutLog) },
        workout_log_exercises: [logExercise],
        workout_log_sets: [existingSet],
      });
      const estimateSpy = jest.spyOn(WorkoutService, 'estimateWorkoutKcal').mockResolvedValue(340);

      try {
        await WorkoutService.updateWorkoutSets('workout-1', [
          { setId: 'set-1', reps: 10, weight: 100 },
        ]);

        expect(estimateSpy).toHaveBeenCalledWith('workout-1');
        expect(draft.totalVolume).toBe(1250);
        expect(draft.caloriesBurned).toBe(340);
      } finally {
        estimateSpy.mockRestore();
      }
    });

    it('keeps existing caloriesBurned for cardio workouts and when estimate is 0 or fails', async () => {
      const setupLog = (overrides: Partial<any>) => {
        const draft: any = {
          totalVolume: 0,
          caloriesBurned: overrides.caloriesBurned ?? 420,
          updatedAt: 0,
        };
        const workoutLog = createMockWorkoutLog({
          id: 'workout-1',
          completedAt: 2000,
          deletedAt: null,
          caloriesBurned: 420,
          calculateVolume: jest.fn().mockResolvedValue(800),
          update: jest.fn((cb: (r: any) => void) => {
            cb(draft);
            return Promise.resolve();
          }),
          ...overrides,
        });
        const logExercise = createMockWorkoutLogExercise({
          id: 'log-exercise-1',
          workoutLogId: workoutLog.id,
          exerciseId: 'ex-1',
        });
        const existingSet = createMockWorkoutLogSet({
          id: 'set-1',
          logExerciseId: logExercise.id,
          prepareUpdate: jest.fn((cb: (r: any) => void) => {
            cb({});
            return {};
          }),
        });
        installTables({
          workout_logs: { find: jest.fn().mockResolvedValue(workoutLog) },
          workout_log_exercises: [logExercise],
          workout_log_sets: [existingSet],
        });
        return { draft };
      };

      const estimateSpy = jest.spyOn(WorkoutService, 'estimateWorkoutKcal');
      try {
        // Cardio watch/estimate calories are never overwritten by set estimation
        const cardio = setupLog({ type: 'cardio', caloriesBurned: 420 });
        await WorkoutService.updateWorkoutSets('workout-1', [{ setId: 'set-1', reps: 5 }]);
        expect(estimateSpy).not.toHaveBeenCalled();
        expect(cardio.draft.caloriesBurned).toBe(420);

        // Zero estimate (e.g., no body weight profile) does not clobber stored calories
        estimateSpy.mockResolvedValueOnce(0);
        const zeroEstimate = setupLog({ caloriesBurned: 420 });
        await WorkoutService.updateWorkoutSets('workout-1', [{ setId: 'set-1', reps: 5 }]);
        expect(zeroEstimate.draft.caloriesBurned).toBe(420);

        // Failure in calorie estimation still saves totalVolume without breaking set editing
        estimateSpy.mockRejectedValueOnce(new Error('profile read failed'));
        const failedEstimate = setupLog({ caloriesBurned: 420 });
        const result = await WorkoutService.updateWorkoutSets('workout-1', [
          { setId: 'set-1', reps: 5 },
        ]);
        expect(result).toEqual({ workoutLogId: 'workout-1', totalVolume: 800 });
        expect(failedEstimate.draft.totalVolume).toBe(800);
        expect(failedEstimate.draft.caloriesBurned).toBe(420);
      } finally {
        estimateSpy.mockRestore();
      }
    });
  });

  describe('updateWorkoutMetadata', () => {
    it('rejects when completedAt is earlier than startedAt', async () => {
      const workoutLog = createMockWorkoutLog({
        id: 'workout-1',
        startedAt: 2000,
        completedAt: 3000,
        deletedAt: null,
      });
      mockDatabase.get.mockReturnValue(
        collection({ find: jest.fn().mockResolvedValue(workoutLog) }) as never
      );

      await expect(
        WorkoutService.updateWorkoutMetadata('workout-1', {
          startedAt: 5000,
          completedAt: 4000,
        })
      ).rejects.toThrow('Completed time cannot be before start time');
      expect(workoutLog.update).not.toHaveBeenCalled();
    });

    it('rejects when updating startedAt past an existing completedAt', async () => {
      const workoutLog = createMockWorkoutLog({
        id: 'workout-1',
        startedAt: 2000,
        completedAt: 3000,
        deletedAt: null,
      });
      mockDatabase.get.mockReturnValue(
        collection({ find: jest.fn().mockResolvedValue(workoutLog) }) as never
      );

      await expect(
        WorkoutService.updateWorkoutMetadata('workout-1', { startedAt: 4000 })
      ).rejects.toThrow('Completed time cannot be before start time');
      expect(workoutLog.update).not.toHaveBeenCalled();
    });

    it('updates timestamps when completedAt >= startedAt', async () => {
      const draft: any = { startedAt: 1000, completedAt: 2000, updatedAt: 0 };
      const workoutLog = createMockWorkoutLog({
        id: 'workout-1',
        startedAt: 1000,
        completedAt: 2000,
        deletedAt: null,
        update: jest.fn((cb: (r: any) => void) => {
          cb(draft);
          return Promise.resolve();
        }),
      });
      mockDatabase.get.mockReturnValue(
        collection({ find: jest.fn().mockResolvedValue(workoutLog) }) as never
      );

      await WorkoutService.updateWorkoutMetadata('workout-1', {
        startedAt: 3000,
        completedAt: 3000,
      });

      expect(draft.startedAt).toBe(3000);
      expect(draft.completedAt).toBe(3000);
    });
  });

  describe('reorderWorkoutLogExercises', () => {
    it('aborts on an unknown exercise id rather than renumbering the survivors', async () => {
      const known = { id: 'log-exercise-1', prepareUpdate: jest.fn() };
      const exercisesCollection = collection({ fetch: jest.fn().mockResolvedValue([known]) });

      mockDatabase.get.mockImplementation((table: string) => {
        if (table === 'workout_logs') {
          return collection({
            find: jest.fn().mockResolvedValue(createMockWorkoutLog({ id: 'workout-1' })),
          }) as never;
        }
        if (table === 'workout_log_exercises') {
          return exercisesCollection as never;
        }
        return collection() as never;
      });

      await expect(
        WorkoutService.reorderWorkoutLogExercises('workout-1', [
          { id: 'log-exercise-1' },
          { id: 'log-exercise-gone' },
        ])
      ).rejects.toThrow('Workout log exercise log-exercise-gone not found');

      expect(known.prepareUpdate).not.toHaveBeenCalled();
      expect(mockDatabase.batch).not.toHaveBeenCalled();
    });

    it('fetches the exercises and their sets in one query each, not one per exercise', async () => {
      const ordered = ['log-exercise-1', 'log-exercise-2', 'log-exercise-3'];
      const rows = ordered.map((id) => ({ id, prepareUpdate: jest.fn().mockReturnValue({ id }) }));
      const exercisesCollection = collection({ fetch: jest.fn().mockResolvedValue(rows) });
      const setsCollection = collection({
        fetch: jest.fn().mockResolvedValue([
          { id: 'set-2', logExerciseId: 'log-exercise-1', setOrder: 2, prepareUpdate: jest.fn() },
          { id: 'set-1', logExerciseId: 'log-exercise-1', setOrder: 1, prepareUpdate: jest.fn() },
        ]),
      });

      mockDatabase.get.mockImplementation((table: string) => {
        if (table === 'workout_logs') {
          return collection({
            find: jest.fn().mockResolvedValue(createMockWorkoutLog({ id: 'workout-1' })),
          }) as never;
        }
        if (table === 'workout_log_exercises') {
          return exercisesCollection as never;
        }
        if (table === 'workout_log_sets') {
          return setsCollection as never;
        }
        return collection() as never;
      });

      await WorkoutService.reorderWorkoutLogExercises(
        'workout-1',
        ordered.map((id) => ({ id }))
      );

      expect(exercisesCollection.query).toHaveBeenCalledTimes(1);
      expect(setsCollection.query).toHaveBeenCalledTimes(1);
      expect(exercisesCollection.find).not.toHaveBeenCalled();
    });
  });

  describe('getWorkoutWithDetails', () => {
    it('should return workout with sets and exercises', async () => {
      const workoutLog = createMockWorkoutLog({
        id: 'workout-1',
        deletedAt: null,
      });

      const logExercise1 = createMockWorkoutLogExercise({ id: 'le-1', exerciseId: 'ex-1' });
      const logExercise2 = createMockWorkoutLogExercise({ id: 'le-2', exerciseId: 'ex-2' });

      const set1 = createMockWorkoutLogSet({
        id: 'set-1',
        logExerciseId: 'le-1',
        setOrder: 1,
      });

      const set2 = createMockWorkoutLogSet({
        id: 'set-2',
        logExerciseId: 'le-2',
        setOrder: 2,
      });

      const exercise1 = createMockExercise({ id: 'ex-1' });
      const exercise2 = createMockExercise({ id: 'ex-2' });

      installTables({
        exercises: [exercise1, exercise2],
        workout_log_exercises: [logExercise1, logExercise2],
        workout_log_sets: [set1, set2],
        workout_logs: { find: jest.fn().mockResolvedValue(workoutLog) },
      });

      const result = await WorkoutService.getWorkoutWithDetails('workout-1');

      expect(result.workoutLog).toBe(workoutLog);
      expect(result.sets.map((s) => [s.id, s.exerciseId])).toEqual([
        ['set-1', 'ex-1'],
        ['set-2', 'ex-2'],
      ]);
      expect(result.exercises).toEqual([exercise1, exercise2]);
    });

    it('returns migrated skipped template placeholders without read-time repair', async () => {
      const workoutLog = createMockWorkoutLog({
        id: 'workout-1',
        completedAt: Date.now(),
        deletedAt: null,
      });
      const performedLogExercise = createMockWorkoutLogExercise({
        id: 'le-performed',
        exerciseId: 'ex-performed',
      });
      const untouchedLogExercise = createMockWorkoutLogExercise({
        id: 'le-untouched',
        exerciseId: 'ex-untouched',
      });
      const skippedLogExercise = createMockWorkoutLogExercise({
        id: 'le-skipped',
        exerciseId: 'ex-skipped',
      });
      const performedSet = createMockWorkoutLogSet({
        id: 'set-performed',
        logExerciseId: performedLogExercise.id,
        completionStatus: 'performed',
        difficultyLevel: 8,
      });
      const untouchedSet = createMockWorkoutLogSet({
        id: 'set-untouched',
        logExerciseId: untouchedLogExercise.id,
        completionStatus: 'skipped',
        difficultyLevel: undefined,
      });
      const skippedSet = createMockWorkoutLogSet({
        id: 'set-skipped',
        logExerciseId: skippedLogExercise.id,
        completionStatus: 'skipped',
        difficultyLevel: undefined,
      });
      const performedExercise = createMockExercise({ id: 'ex-performed' });
      const untouchedExercise = createMockExercise({ id: 'ex-untouched' });
      const skippedExercise = createMockExercise({ id: 'ex-skipped' });

      installTables({
        exercises: [performedExercise, untouchedExercise, skippedExercise],
        workout_log_exercises: [performedLogExercise, untouchedLogExercise, skippedLogExercise],
        workout_log_sets: [performedSet, untouchedSet, skippedSet],
        workout_logs: { find: jest.fn().mockResolvedValue(workoutLog) },
      });

      const result = await WorkoutService.getWorkoutWithDetails('workout-1');

      expect(result.sets.map((set) => [set.id, set.isSkipped])).toEqual([
        ['set-performed', false],
        ['set-untouched', true],
        ['set-skipped', true],
      ]);
      expect(result.logExercises.map((exercise) => exercise.id)).toEqual([
        'le-performed',
        'le-untouched',
        'le-skipped',
      ]);
      expect(result.exercises).toEqual([performedExercise, untouchedExercise, skippedExercise]);
      expect(Q.oneOf).toHaveBeenLastCalledWith(['ex-performed', 'ex-untouched', 'ex-skipped']);
    });

    it('keeps explicitly performed imported sets without fabricating an RPE', async () => {
      const workoutLog = createMockWorkoutLog({
        id: 'imported-workout',
        templateId: undefined,
        completedAt: Date.now(),
        deletedAt: null,
      });
      const logExercise = createMockWorkoutLogExercise({
        id: 'imported-log-exercise',
        exerciseId: 'imported-exercise',
      });
      const importedSet = createMockWorkoutLogSet({
        id: 'imported-set',
        logExerciseId: logExercise.id,
        completionStatus: 'performed',
        difficultyLevel: undefined,
      });
      const exercise = createMockExercise({ id: 'imported-exercise' });

      installTables({
        exercises: [exercise],
        workout_log_exercises: [logExercise],
        workout_log_sets: [importedSet],
        workout_logs: { find: jest.fn().mockResolvedValue(workoutLog) },
      });

      const result = await WorkoutService.getWorkoutWithDetails(workoutLog.id);

      expect(result.sets.map((set) => set.id)).toEqual(['imported-set']);
      expect(result.logExercises).toEqual([logExercise]);
      expect(result.exercises).toEqual([exercise]);
    });

    it('should get sets ordered by set_order asc', async () => {
      const workoutLog = createMockWorkoutLog({
        id: 'workout-1',
        deletedAt: null,
      });

      const logExercise = createMockWorkoutLogExercise({ id: 'le-1', exerciseId: 'ex-1' });
      const set1 = createMockWorkoutLogSet({ id: 'set-1', logExerciseId: 'le-1', setOrder: 1 });
      const set2 = createMockWorkoutLogSet({ id: 'set-2', logExerciseId: 'le-1', setOrder: 2 });

      installTables({
        workout_log_exercises: [logExercise],
        workout_log_sets: [set1, set2],
        workout_logs: { find: jest.fn().mockResolvedValue(workoutLog) },
      });

      const result = await WorkoutService.getWorkoutWithDetails('workout-1');

      expect(result.sets.map((s) => s.setOrder)).toEqual([1, 2]);
    });

    it('should get unique exercises for sets', async () => {
      const workoutLog = createMockWorkoutLog({
        id: 'workout-1',
        deletedAt: null,
      });

      const logExercise1 = createMockWorkoutLogExercise({ id: 'le-1', exerciseId: 'ex-1' });
      const logExercise2 = createMockWorkoutLogExercise({ id: 'le-2', exerciseId: 'ex-1' });
      const logExercise3 = createMockWorkoutLogExercise({ id: 'le-3', exerciseId: 'ex-2' });

      const set1 = createMockWorkoutLogSet({ id: 'set-1', logExerciseId: 'le-1' });
      const set2 = createMockWorkoutLogSet({ id: 'set-2', logExerciseId: 'le-2' });
      const set3 = createMockWorkoutLogSet({ id: 'set-3', logExerciseId: 'le-3' });

      const exercise1 = createMockExercise({ id: 'ex-1' });
      const exercise2 = createMockExercise({ id: 'ex-2' });

      installTables({
        exercises: [exercise1, exercise2],
        workout_log_exercises: [logExercise1, logExercise2, logExercise3],
        workout_log_sets: [set1, set2, set3],
        workout_logs: { find: jest.fn().mockResolvedValue(workoutLog) },
      });

      const result = await WorkoutService.getWorkoutWithDetails('workout-1');

      expect(result.exercises).toHaveLength(2);
    });

    it('should filter out deleted sets', async () => {
      const workoutLog = createMockWorkoutLog({
        id: 'workout-1',
        deletedAt: null,
      });

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get
        .mockReturnValueOnce({
          find: jest.fn().mockResolvedValue(workoutLog),
        } as any)
        .mockReturnValueOnce({
          query: jest.fn().mockReturnValue(mockQuery),
        } as any)
        .mockReturnValueOnce({
          query: jest.fn().mockReturnValue({ fetch: jest.fn().mockResolvedValue([]) }),
        } as any);

      const result = await WorkoutService.getWorkoutWithDetails('workout-1');

      expect(result.sets).toEqual([]);
    });

    it('should throw error when workout is deleted', async () => {
      const workoutLog = createMockWorkoutLog({
        id: 'workout-1',
        deletedAt: Date.now(),
      });

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReset();
      mockDatabase.get
        .mockReturnValueOnce({
          find: jest.fn().mockResolvedValue(workoutLog),
        } as any)
        .mockReturnValue({
          query: jest.fn().mockReturnValue(mockQuery),
        } as any);

      await expect(WorkoutService.getWorkoutWithDetails('workout-1')).rejects.toThrow(
        'Workout log has been deleted'
      );
    });

    it('queries exercises without filtering out soft-deleted records', async () => {
      const workoutLog = createMockWorkoutLog({ id: 'workout-1', deletedAt: null });
      const logExercise = createMockWorkoutLogExercise({ id: 'le-1', exerciseId: 'ex-deleted' });
      const deletedExercise = createMockExercise({ id: 'ex-deleted', deletedAt: 12345 });
      const exercisesQuery = jest.fn().mockReturnValue({
        fetch: jest.fn().mockResolvedValue([deletedExercise]),
      });

      mockDatabase.get.mockImplementation((table: string) => {
        if (table === 'workout_logs') {
          return collection({ find: jest.fn().mockResolvedValue(workoutLog) }) as any;
        }
        if (table === 'workout_log_exercises') {
          return collection({ fetch: jest.fn().mockResolvedValue([logExercise]) }) as any;
        }
        if (table === 'workout_log_sets') {
          return collection({ fetch: jest.fn().mockResolvedValue([]) }) as any;
        }
        if (table === 'exercises') {
          return { query: exercisesQuery } as any;
        }
        return collection() as any;
      });

      const result = await WorkoutService.getWorkoutWithDetails('workout-1');

      expect(result.exercises).toEqual([deletedExercise]);
      const clauses = exercisesQuery.mock.calls[0];
      expect(clauses.some((c: any) => c.field === 'deleted_at')).toBe(false);
    });
  });

  describe('getWorkoutLogsByTemplate', () => {
    it('should return logs for specific template', async () => {
      const workout1 = createMockWorkoutLog({
        templateId: 'template-1',
        completedAt: Date.now(),
      });

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([workout1]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockQuery),
      } as any);

      const result = await WorkoutService.getWorkoutLogsByTemplate('template-1');

      expect(result).toEqual([workout1]);
    });

    it('should filter completed workouts only', async () => {
      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockQuery),
      } as any);

      const result = await WorkoutService.getWorkoutLogsByTemplate('template-1');

      expect(result).toEqual([]);
    });

    it('should respect limit parameter', async () => {
      const workout1 = createMockWorkoutLog({
        templateId: 'template-1',
        completedAt: Date.now(),
      });

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([workout1]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockQuery),
      } as any);

      const result = await WorkoutService.getWorkoutLogsByTemplate('template-1', { limit: 1 });

      expect(result).toEqual([workout1]);
    });

    it('should order by started_at desc', async () => {
      const workout1 = createMockWorkoutLog({
        templateId: 'template-1',
        startedAt: Date.now() - 1000,
        completedAt: Date.now() - 500,
      });

      const workout2 = createMockWorkoutLog({
        templateId: 'template-1',
        startedAt: Date.now(),
        completedAt: Date.now() + 500,
      });

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([workout2, workout1]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockQuery),
      } as any);

      const result = await WorkoutService.getWorkoutLogsByTemplate('template-1');

      expect(result).toEqual([workout2, workout1]);
    });

    it('should filter out deleted workouts', async () => {
      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockQuery),
      } as any);

      const result = await WorkoutService.getWorkoutLogsByTemplate('template-1');

      expect(result).toEqual([]);
    });

    it('matches the template id exactly, in the same window and page as the history list', async () => {
      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([]),
        extend: jest.fn().mockReturnThis(),
      };
      const query = jest.fn().mockReturnValue(mockQuery);
      mockDatabase.get.mockReturnValue({ query } as any);
      const timeframe = { startDate: 100, endDate: 200 };

      await WorkoutService.getWorkoutLogsByTemplate('template-1', {
        timeframe,
        limit: 5,
        offset: 10,
      });

      expect(mockDatabase.get).toHaveBeenCalledWith('workout_logs');
      expect(mockQuery.extend).toHaveBeenCalledWith(
        Q.where('started_at', Q.gte(100)),
        Q.where('started_at', Q.lte(200))
      );
      expect(mockQuery.extend).toHaveBeenCalledWith(Q.where('template_id', 'template-1'));
      expect(mockQuery.extend).toHaveBeenCalledWith(Q.skip(10), Q.take(5));
    });

    it('reports whether the template has a completed session', async () => {
      const mockQuery = {
        fetch: jest
          .fn()
          .mockResolvedValueOnce([createMockWorkoutLog({ completedAt: 1 })])
          .mockResolvedValueOnce([]),
        extend: jest.fn().mockReturnThis(),
      };
      mockDatabase.get.mockReturnValue({ query: jest.fn().mockReturnValue(mockQuery) } as any);

      expect(await WorkoutService.hasCompletedSessions('template-1')).toBe(true);
      expect(await WorkoutService.hasCompletedSessions('template-1')).toBe(false);
      expect(mockQuery.extend).toHaveBeenCalledWith(Q.take(1));
    });
  });

  describe('deleteWorkoutLog', () => {
    it('soft-deletes the log and its exercises and sets through the open writer', async () => {
      const workoutLog = createMockWorkoutLog({ markAsDeleted: jest.fn() });
      const logExercise = createMockWorkoutLogExercise({
        id: 'log-exercise-1',
        markAsDeleted: jest.fn(),
      });
      const set = createMockWorkoutLogSet({ id: 'set-1', markAsDeleted: jest.fn() });

      installTables({
        workout_log_exercises: [logExercise],
        workout_log_sets: [set],
        workout_logs: { find: jest.fn().mockResolvedValue(workoutLog) },
      });

      await WorkoutService.deleteWorkoutLog(workoutLog.id);

      expect(workoutLog.markAsDeleted).toHaveBeenCalledTimes(1);
      expect(logExercise.markAsDeleted).toHaveBeenCalledTimes(1);
      expect(set.markAsDeleted).toHaveBeenCalledTimes(1);
      expect(mockCallWriter).toHaveBeenCalledTimes(3);
    });
  });

  describe('start-of-workout progression', () => {
    afterEach(() => jest.restoreAllMocks());

    it('starting a workout still succeeds when progression fails', async () => {
      const mockTemplate = createMockWorkoutTemplate({
        id: 'template-1',
        deletedAt: null,
        startWorkout: jest.fn().mockResolvedValue(createMockWorkoutLog({ id: 'wl-1' })),
      });
      mockDatabase.get.mockReturnValue(
        collection({ find: jest.fn().mockResolvedValue(mockTemplate) }) as any
      );
      jest
        .spyOn(WorkoutProgressionService, 'applyStartProgression')
        .mockRejectedValue(new Error('boom'));

      await expect(WorkoutService.startWorkoutFromTemplate('template-1')).resolves.toBeDefined();
    });
  });
});
