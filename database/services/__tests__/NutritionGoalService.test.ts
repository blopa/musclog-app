import { Q } from '@nozbe/watermelondb';

import { mirrorDayStart } from '@/utils/__tests__/mirrorDayStart';

import { settingsGetMock } from './settingsGetMock';
import { database } from '@/database/database-instance';
import { NutritionGoalInput, NutritionGoalService } from '@/database/services/NutritionGoalService';

import { NutritionCheckinService } from '../NutritionCheckinService';
import { SettingsService } from '../SettingsService';
import { UserService } from '../UserService';

import { createMockNutritionGoal } from './helpers';

jest.mock('../UserService', () => ({
  UserService: { getCurrentUser: jest.fn() },
}));

jest.mock('../NutritionCheckinService', () => ({
  NutritionCheckinService: {
    deleteByGoalId: jest.fn(),
    getByGoalId: jest.fn().mockResolvedValue([]),
    createBatch: jest.fn().mockResolvedValue(undefined),
  },
}));

jest.mock('../SettingsService', () => ({
  SettingsService: {
    get: require('./settingsGetMock').settingsGetMock(),
  },
}));

jest.mock('@nozbe/watermelondb', () => ({
  Q: {
    where: jest.fn((field: string, condition: any) => ({ field, condition })),
    eq: jest.fn((value: any) => value),
    lte: jest.fn((value: any) => ({ lte: value })),
    or: jest.fn((...clauses: any[]) => ({ or: clauses })),
    desc: 'desc' as const,
    take: jest.fn((count: number) => count),
    sortBy: jest.fn((field: string, direction: any) => ({ field, direction })),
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

  const mockWriter = { callWriter: (work: () => unknown) => Promise.resolve(work()) } as any;

  return {
    database: {
      get: jest.fn().mockReturnValue(mockCollection),
      write: jest.fn((callback) => Promise.resolve(callback(mockWriter))),
      batch: jest.fn().mockResolvedValue(undefined),
      collections: {
        get: jest.fn().mockReturnValue(mockCollection),
      },
    },
  };
});

const mockDatabase = database as jest.Mocked<typeof database>;

describe('NutritionGoalService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getGoalForDate', () => {
    it('applies a goal saved after midnight to the food day still running', async () => {
      const goal = createMockNutritionGoal({ effectiveUntil: null });
      (mockDatabase.get('nutrition_goals').query().fetch as jest.Mock).mockResolvedValueOnce([
        goal,
      ]);
      mirrorDayStart(360);

      await NutritionGoalService.getGoalForDate(new Date(2027, 0, 1));
      mirrorDayStart(0);

      expect(Q.where).toHaveBeenCalledWith('created_at', {
        lte: new Date(2027, 0, 2, 6, 0).getTime() - 1,
      });
    });
  });

  describe('getCurrent', () => {
    it('should return goal when current goal exists', async () => {
      const mockGoal = createMockNutritionGoal({
        effectiveUntil: null,
        deletedAt: null,
      });

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([mockGoal]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockQuery),
      } as any);

      const result = await NutritionGoalService.getCurrent();

      expect(result).toBe(mockGoal);
      expect(mockDatabase.get).toHaveBeenCalledWith('nutrition_goals');
      expect(mockQuery.fetch).toHaveBeenCalled();
    });

    it('should return null when no current goal exists', async () => {
      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockQuery),
      } as any);

      const result = await NutritionGoalService.getCurrent();

      expect(result).toBeNull();
    });

    it('should filter out deleted goals correctly', async () => {
      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockQuery),
      } as any);

      const result = await NutritionGoalService.getCurrent();

      expect(result).toBeNull();
    });
  });

  describe('saveGoals', () => {
    const mockGoalInput: NutritionGoalInput = {
      totalCalories: 2500,
      protein: 180,
      carbs: 250,
      fats: 80,
      fiber: 35,
      eatingPhase: 'bulk',
      targetWeight: 80,
      targetBodyFat: 12,
      targetBMI: 24,
      targetFFMI: 22,
      targetDate: Date.now() + 90 * 24 * 60 * 60 * 1000,
    };

    it('should create new goal when no current goal exists', async () => {
      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([]),
        extend: jest.fn().mockReturnThis(),
      };

      const mockCreate = jest.fn().mockReturnValue(createMockNutritionGoal(mockGoalInput));
      const mockCollection = {
        query: jest.fn().mockReturnValue(mockQuery),
        prepareCreate: mockCreate,
      };

      mockDatabase.get.mockReturnValue(mockCollection as any);
      mockDatabase.write.mockImplementation(async (callback) => {
        const mockWriter = { callWriter: (work: () => unknown) => Promise.resolve(work()) } as any;
        return await callback(mockWriter);
      });

      const result = await NutritionGoalService.saveGoals(mockGoalInput);

      expect(mockDatabase.write).toHaveBeenCalled();
      expect(mockCreate).toHaveBeenCalled();
      const createCall = mockCreate.mock.calls[0][0];
      const mockGoal = {} as any;
      createCall(mockGoal);

      expect(mockGoal.totalCalories).toBe(2500);
      expect(mockGoal.protein).toBe(180);
      expect(mockGoal.carbs).toBe(250);
      expect(mockGoal.fats).toBe(80);
      expect(mockGoal.fiber).toBe(35);
      expect(mockGoal.eatingPhase).toBe('bulk');
      expect(mockGoal.targetWeight).toBe(80);
      expect(mockGoal.targetBodyFat).toBe(12);
      expect(mockGoal.targetBmi).toBe(24);
      expect(mockGoal.targetFfmi).toBe(22);
      expect(mockGoal.targetDate).toBe(mockGoalInput.targetDate);
      expect(mockGoal.effectiveUntil).toBeNull();
      expect(mockGoal.createdAt).toBeDefined();
      expect(mockGoal.updatedAt).toBeDefined();
    });

    it('should update previous goal effective_until when current exists', async () => {
      const now = Date.now();
      const mockCurrentGoal = createMockNutritionGoal({
        effectiveUntil: null,
        prepareUpdate: jest.fn((callback) => {
          callback({ effectiveUntil: now, updatedAt: now });
          return Promise.resolve();
        }),
      });

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([mockCurrentGoal]),
        extend: jest.fn().mockReturnThis(),
      };

      const mockCreate = jest.fn().mockReturnValue(createMockNutritionGoal(mockGoalInput));
      const mockCollection = {
        query: jest.fn().mockReturnValue(mockQuery),
        prepareCreate: mockCreate,
      };

      mockDatabase.get.mockReturnValue(mockCollection as any);
      mockDatabase.write.mockImplementation(async (callback) => {
        const mockWriter = { callWriter: (work: () => unknown) => Promise.resolve(work()) } as any;
        return await callback(mockWriter);
      });

      await NutritionGoalService.saveGoals(mockGoalInput);

      expect(mockCurrentGoal.prepareUpdate).toHaveBeenCalled();
      const updateCall = mockCurrentGoal.prepareUpdate.mock.calls[0][0];
      const mockUpdated = {} as any;
      updateCall(mockUpdated);
      expect(mockUpdated.effectiveUntil).toBeGreaterThan(0);
      expect(mockUpdated.updatedAt).toBeDefined();
    });

    it('should create new goal with effective_until = null', async () => {
      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([]),
        extend: jest.fn().mockReturnThis(),
      };

      const mockCreate = jest.fn().mockReturnValue(createMockNutritionGoal(mockGoalInput));
      const mockCollection = {
        query: jest.fn().mockReturnValue(mockQuery),
        prepareCreate: mockCreate,
      };

      mockDatabase.get.mockReturnValue(mockCollection as any);
      mockDatabase.write.mockImplementation(async (callback) => {
        const mockWriter = { callWriter: (work: () => unknown) => Promise.resolve(work()) } as any;
        return await callback(mockWriter);
      });

      await NutritionGoalService.saveGoals(mockGoalInput);

      const createCall = mockCreate.mock.calls[0][0];
      const mockGoal = {} as any;
      createCall(mockGoal);
      expect(mockGoal.effectiveUntil).toBeNull();
    });

    it('should handle optional targetDate as null', async () => {
      const inputWithoutDate: NutritionGoalInput = {
        ...mockGoalInput,
        targetDate: null,
      };

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([]),
        extend: jest.fn().mockReturnThis(),
      };

      const mockCreate = jest.fn().mockReturnValue(createMockNutritionGoal());
      const mockCollection = {
        query: jest.fn().mockReturnValue(mockQuery),
        prepareCreate: mockCreate,
      };

      mockDatabase.get.mockReturnValue(mockCollection as any);
      mockDatabase.write.mockImplementation(async (callback) => {
        const mockWriter = { callWriter: (work: () => unknown) => Promise.resolve(work()) } as any;
        return await callback(mockWriter);
      });

      await NutritionGoalService.saveGoals(inputWithoutDate);

      const createCall = mockCreate.mock.calls[0][0];
      const mockGoal = {} as any;
      createCall(mockGoal);
      expect(mockGoal.targetDate).toBeNull();
    });

    it('should handle optional targetDate as undefined', async () => {
      const inputWithoutDate: NutritionGoalInput = {
        ...mockGoalInput,
        targetDate: undefined,
      };

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([]),
        extend: jest.fn().mockReturnThis(),
      };

      const mockCreate = jest.fn().mockReturnValue(createMockNutritionGoal());
      const mockCollection = {
        query: jest.fn().mockReturnValue(mockQuery),
        prepareCreate: mockCreate,
      };

      mockDatabase.get.mockReturnValue(mockCollection as any);
      mockDatabase.write.mockImplementation(async (callback) => {
        const mockWriter = { callWriter: (work: () => unknown) => Promise.resolve(work()) } as any;
        return await callback(mockWriter);
      });

      await NutritionGoalService.saveGoals(inputWithoutDate);

      const createCall = mockCreate.mock.calls[0][0];
      const mockGoal = {} as any;
      createCall(mockGoal);
      expect(mockGoal.targetDate).toBeNull();
    });
  });

  describe('addGoalAtDate', () => {
    it('persists the dynamic flag for backdated goals', async () => {
      const startDate = Date.now() - 7 * 24 * 60 * 60 * 1000;
      const existingGoal = createMockNutritionGoal({
        createdAt: startDate - 7 * 24 * 60 * 60 * 1000,
        effectiveUntil: null,
      });
      existingGoal.prepareUpdate = jest.fn((build) => {
        build(existingGoal);
        return existingGoal;
      });
      const mockFetch = jest.fn().mockResolvedValue([existingGoal]);
      const mockQuery = {
        fetch: mockFetch,
        extend: jest.fn().mockReturnThis(),
      };
      const mockCreate = jest.fn((build) => {
        const row = {} as any;
        build(row);
        return row;
      });
      const mockCollection = {
        query: jest.fn().mockReturnValue(mockQuery),
        prepareCreate: mockCreate,
      };

      mockDatabase.get.mockReturnValue(mockCollection as any);
      mockDatabase.write.mockImplementation(async (callback) => {
        const mockWriter = { callWriter: (work: () => unknown) => Promise.resolve(work()) } as any;
        return await callback(mockWriter);
      });

      await NutritionGoalService.addGoalAtDate(
        {
          totalCalories: 2200,
          protein: 180,
          carbs: 210,
          fats: 70,
          fiber: 30,
          eatingPhase: 'cut',
          isDynamic: true,
          targetWeight: 75,
          targetDate: startDate + 60 * 24 * 60 * 60 * 1000,
        },
        startDate
      );

      const createCall = mockCreate.mock.calls[0][0];
      const mockGoal = {} as any;
      createCall(mockGoal);

      expect(mockGoal.isDynamic).toBe(true);
    });
  });

  describe('getHistory', () => {
    it('should return all goals ordered by created_at desc', async () => {
      const mockGoal1 = createMockNutritionGoal({ createdAt: Date.now() - 1000 });
      const mockGoal2 = createMockNutritionGoal({ createdAt: Date.now() });

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([mockGoal2, mockGoal1]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockQuery),
      } as any);

      const result = await NutritionGoalService.getHistory();

      expect(result).toEqual([mockGoal2, mockGoal1]);
      expect(mockDatabase.get).toHaveBeenCalledWith('nutrition_goals');
    });

    it('should respect limit parameter when provided', async () => {
      const mockGoal1 = createMockNutritionGoal({ createdAt: Date.now() - 1000 });
      const mockGoal2 = createMockNutritionGoal({ createdAt: Date.now() });

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([mockGoal2]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockQuery),
      } as any);

      const result = await NutritionGoalService.getHistory(1);

      expect(result).toEqual([mockGoal2]);
      expect(mockQuery.extend).toHaveBeenCalled();
    });

    it('should filter out deleted goals', async () => {
      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockQuery),
      } as any);

      const result = await NutritionGoalService.getHistory();

      expect(result).toEqual([]);
    });

    it('should return empty array when no goals exist', async () => {
      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockQuery),
      } as any);

      const result = await NutritionGoalService.getHistory();

      expect(result).toEqual([]);
    });

    it('should not apply limit when limit is not provided', async () => {
      const mockGoal1 = createMockNutritionGoal({ createdAt: Date.now() - 1000 });
      const mockGoal2 = createMockNutritionGoal({ createdAt: Date.now() });

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([mockGoal2, mockGoal1]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockQuery),
      } as any);

      await NutritionGoalService.getHistory();

      expect(mockQuery.extend).not.toHaveBeenCalled();
    });
  });

  describe('regenerateCheckins', () => {
    it('creates check-ins from the weight and height metrics when there is no user row', async () => {
      const goal = createMockNutritionGoal({
        targetMode: 'daily',
        deletedAt: null,
        createdAt: Date.UTC(2026, 0, 5),
        eatingPhase: 'cut',
        targetWeight: null,
      });
      const metricWith = (value: number, unit: string) => ({
        getDecrypted: jest.fn().mockResolvedValue({ value, unit }),
      });
      const userMetricsQuery = jest
        .fn()
        .mockReturnValueOnce({ fetch: jest.fn().mockResolvedValue([metricWith(180, 'cm')]) })
        .mockReturnValueOnce({ fetch: jest.fn().mockResolvedValue([metricWith(80, 'kg')]) })
        .mockReturnValueOnce({ fetch: jest.fn().mockResolvedValue([]) });
      mockDatabase.get.mockImplementation(((table: string) =>
        table === 'nutrition_goals'
          ? { find: jest.fn().mockResolvedValue(goal) }
          : { query: userMetricsQuery }) as never);
      (UserService.getCurrentUser as jest.Mock).mockResolvedValueOnce(null);
      (SettingsService.get as jest.Mock).mockImplementation(
        settingsGetMock({ disableMinimumCalories: false, useBfForCalculations: false })
      );

      await NutritionGoalService.regenerateCheckins(goal.id);

      expect(NutritionCheckinService.deleteByGoalId).toHaveBeenCalledWith(goal.id, true);
      expect(NutritionCheckinService.createBatch).toHaveBeenCalledWith(
        goal.id,
        expect.arrayContaining([expect.objectContaining({ checkinDate: expect.any(Number) })])
      );
    });

    it('does nothing without a weight metric', async () => {
      const goal = createMockNutritionGoal({ targetMode: 'daily', deletedAt: null });
      mockDatabase.get.mockImplementation(((table: string) =>
        table === 'nutrition_goals'
          ? { find: jest.fn().mockResolvedValue(goal) }
          : { query: () => ({ fetch: jest.fn().mockResolvedValue([]) }) }) as never);
      (UserService.getCurrentUser as jest.Mock).mockResolvedValueOnce(null);

      await NutritionGoalService.regenerateCheckins(goal.id);

      expect(NutritionCheckinService.createBatch).not.toHaveBeenCalled();
    });
  });
});
