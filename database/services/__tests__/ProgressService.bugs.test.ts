import { fetchByIds } from '@/database/queryByIds';
import { CycleRepository, readPeriods } from '@/database/repositories/CycleRepository';
import { ProgressService } from '@/database/services/ProgressService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { utcDayKeyFromLocalDate } from '@/utils/calendarDate';

jest.mock('@nozbe/watermelondb', () => ({
  Q: {
    where: jest.fn((col, cond) => ({ col, cond })),
    eq: jest.fn((val) => ({ eq: val })),
    gte: jest.fn(),
    lt: jest.fn(),
    lte: jest.fn(),
    between: jest.fn(),
    and: jest.fn(),
    or: jest.fn(),
    oneOf: jest.fn(() => {
      throw new Error('unbounded Q.oneOf must not be called directly');
    }),
    notEq: jest.fn(),
    sortBy: jest.fn(),
    desc: 'desc',
    asc: 'asc',
  },
}));
jest.mock('@/database/database-instance', () => ({ database: { get: jest.fn() } }));
jest.mock('@/database/queryByIds', () => ({
  fetchByIds: jest.fn(),
}));
jest.mock('@/database/services/NutritionService', () => ({ NutritionService: {} }));
jest.mock('@/database/repositories/CycleRepository', () => ({
  CycleRepository: {
    cycles: jest.fn(),
    periods: jest.fn(),
  },
  readPeriods: jest.fn(),
}));
jest.mock('@/database/services/UserService', () => ({
  UserService: { getCurrentUser: jest.fn() },
}));
jest.mock('@/database/services/NutritionGoalService', () => ({
  NutritionGoalService: { getCurrent: jest.fn() },
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { get: require('./settingsGetMock').settingsGetMock() },
}));
jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: {
    getMetricsHistory: jest.fn(),
    getUserBodyWeightKgForVolume: jest.fn(),
  },
}));

const svc = ProgressService as unknown as {
  calculateMuscleGroupSets: (logs: unknown[]) => Promise<{ muscleGroup: string; sets: number }[]>;
  calculateMacroMuscleHistory: (
    nutritionDaily: unknown[],
    workoutLogs: unknown[],
    startDate: number,
    endDate: number,
    aggregation: 'daily' | 'weekly' | 'monthly'
  ) => Promise<{ date: number; muscleGroupVolume: Record<string, number> }[]>;
  calculateBodyCompProteinHistory: (
    weightPoints: { date: number; value: number }[],
    fatPoints: { date: number; value: number }[],
    nutritionDaily: {
      date: number;
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
      fiber: number;
    }[],
    aggregation: 'daily' | 'weekly' | 'monthly'
  ) => { date: number; protein: number; weightChange: number; fatChange: number }[];
  calculateMenstrualPhaseHistory: (
    weightPoints: { date: number; value: number }[],
    workoutLogs: unknown[],
    startDate: number,
    endDate: number,
    aggregation: 'daily' | 'weekly' | 'monthly'
  ) => Promise<
    {
      date: number;
      band: string;
      workoutScore: number;
      energyLevel: number;
      weight: number;
    }[]
  >;
};

describe('ProgressService bug fixes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('chunks large workout log / exercise / set ID lists via fetchByIds in calculateMuscleGroupSets and calculateMacroMuscleHistory', async () => {
    const logs = Array.from({ length: 1200 }, (_, i) => ({
      id: `log-${i}`,
      startedAt: Date.UTC(2026, 0, 2, 12),
      timezone: '+00:00',
    }));

    jest.mocked(fetchByIds).mockImplementation(async (table: string) => {
      if (table === 'workout_log_exercises') {
        return [{ id: 'le-1', workoutLogId: 'log-0', exerciseId: 'ex-1' }] as never;
      }
      if (table === 'exercises') {
        return [{ id: 'ex-1', muscleGroup: 'Chest', equipmentType: 'barbell' }] as never;
      }
      if (table === 'workout_log_sets') {
        return [
          {
            id: 'set-1',
            logExerciseId: 'le-1',
            weight: 100,
            reps: 5,
            repsInReserve: 2,
            setType: 'working',
            completionStatus: 'performed',
          },
        ] as never;
      }
      return [] as never;
    });
    jest.mocked(UserMetricService.getUserBodyWeightKgForVolume).mockResolvedValue(80);

    const sets = await svc.calculateMuscleGroupSets(logs);
    expect(sets).toEqual([{ muscleGroup: 'Chest', sets: 1 }]);
    expect(fetchByIds).toHaveBeenCalledWith(
      'workout_log_exercises',
      'workout_log_id',
      expect.arrayContaining(['log-0', 'log-1199']),
      expect.anything()
    );

    const macroMuscle = await svc.calculateMacroMuscleHistory(
      [
        {
          date: Date.UTC(2026, 0, 2),
          calories: 2000,
          protein: 150,
          carbs: 200,
          fat: 60,
          fiber: 25,
        },
      ],
      logs,
      Date.UTC(2026, 0, 1),
      Date.UTC(2026, 0, 3),
      'daily'
    );
    expect(macroMuscle).toHaveLength(1);
    expect(macroMuscle[0].muscleGroupVolume.Chest).toBeGreaterThan(0);
  });

  it('sorts timestamps numerically rather than lexicographically in calculateBodyCompProteinHistory', () => {
    // 999999999999 (12 digits, ~2001) vs 1000000000000 (13 digits) would sort backwards lexicographically
    const t1 = 900_000_000_000;
    const t2 = 1_000_000_000_000;
    const nutrition = [
      { date: t2, calories: 2200, protein: 160, carbs: 200, fat: 70, fiber: 25 },
      { date: t1, calories: 2000, protein: 140, carbs: 180, fat: 60, fiber: 25 },
    ];
    const weights = [
      { date: t1, value: 82 },
      { date: t2, value: 80 },
    ];

    const result = svc.calculateBodyCompProteinHistory(weights, [], nutrition, 'daily');
    expect(result).toHaveLength(1);
    expect(result[0].date).toBe(t2);
    expect(result[0].weightChange).toBe(-2);
  });

  it('aligns dayTs with UTC-normalized workout/energy keys and localDayTs with periodBandAt outside UTC+0', async () => {
    jest.mocked(CycleRepository.cycles).mockReturnValue({
      fetch: jest.fn().mockResolvedValue([{ id: 'c1', isActive: true }]),
    } as never);
    jest.mocked(CycleRepository.periods).mockReturnValue({
      fetch: jest.fn().mockResolvedValue([]),
    } as never);

    // Local midnight timestamps for June 10..12, 2026 (works in any local TZ, including non-UTC+0)
    const localDay = (d: number) => new Date(2026, 5, d).getTime();
    const startDate = localDay(10);
    const endDate = new Date(2026, 5, 12, 23, 59, 59, 999).getTime();

    jest.mocked(readPeriods).mockResolvedValue([
      {
        id: 'p1',
        cycleId: 'c1',
        startDate: localDay(10),
        endDate: localDay(11),
        endKind: 'logged',
        timezone: '',
        excludedFromStats: false,
        note: '',
      },
    ]);

    // Simulate a workout and mood entry logged with timezone '+05:00' or '-05:00' on June 10
    const june10NoonLocal = new Date(2026, 5, 10, 12, 0, 0).getTime();
    const june10UtcKey = utcDayKeyFromLocalDate(new Date(localDay(10)));

    jest.mocked(UserMetricService.getMetricsHistory).mockResolvedValue([
      {
        date: june10NoonLocal,
        timezone: null,
        getDecrypted: async () => ({ value: 4, unit: undefined, date: june10NoonLocal }),
      } as never,
    ]);

    const workoutLogs = [
      {
        id: 'w1',
        startedAt: june10NoonLocal,
        timezone: null,
        workoutScore: 8.5,
      },
    ];
    const weightPoints = [{ date: june10UtcKey, value: 65 }];

    const result = await svc.calculateMenstrualPhaseHistory(
      weightPoints,
      workoutLogs,
      startDate,
      endDate,
      'daily'
    );

    expect(result).toHaveLength(3);
    expect(result[0]).toEqual({
      date: june10UtcKey,
      band: 'period',
      workoutScore: 8.5,
      energyLevel: 4,
      weight: 65,
    });
    expect(result[1].band).toBe('period');
    expect(result[2].band).toBe('other');
  });

  it('keeps the month that holds the data in the monthly cycle view', async () => {
    jest.mocked(CycleRepository.cycles).mockReturnValue({
      fetch: jest.fn().mockResolvedValue([{ id: 'c1', isActive: true }]),
    } as never);
    jest.mocked(CycleRepository.periods).mockReturnValue({
      fetch: jest.fn().mockResolvedValue([]),
    } as never);
    jest.mocked(readPeriods).mockResolvedValue([
      {
        id: 'p1',
        cycleId: 'c1',
        startDate: new Date(2026, 11, 9).getTime(),
        endDate: new Date(2026, 11, 13).getTime(),
        endKind: 'logged',
        timezone: '',
        excludedFromStats: false,
        note: '',
      },
    ]);
    jest.mocked(UserMetricService.getMetricsHistory).mockResolvedValue([]);

    const result = await svc.calculateMenstrualPhaseHistory(
      [],
      [],
      new Date(2026, 10, 24).getTime(),
      new Date(2026, 11, 23, 23, 59).getTime(),
      'monthly'
    );

    expect(result.map((point) => point.date)).toEqual([
      utcDayKeyFromLocalDate(new Date(2026, 10, 1)),
      utcDayKeyFromLocalDate(new Date(2026, 11, 1)),
    ]);
  });
});
