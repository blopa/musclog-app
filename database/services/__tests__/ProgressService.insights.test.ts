import { settingsGetMock } from './settingsGetMock';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { ProgressService } from '@/database/services/ProgressService';
import { SettingsService } from '@/database/services/SettingsService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { UserService } from '@/database/services/UserService';

jest.mock('@nozbe/watermelondb', () => ({
  Q: {
    where: jest.fn(),
    eq: jest.fn(),
    gte: jest.fn(),
    lt: jest.fn(),
    lte: jest.fn(),
    between: jest.fn(),
    and: jest.fn(),
    or: jest.fn(),
    oneOf: jest.fn(),
    notEq: jest.fn(),
    sortBy: jest.fn(),
    desc: 'desc',
    asc: 'asc',
  },
}));
jest.mock('@/database/database-instance', () => ({ database: { get: jest.fn() } }));
jest.mock('@/database/services/NutritionService', () => ({ NutritionService: {} }));
jest.mock('@/database/repositories/CycleRepository', () => ({
  CycleRepository: {},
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
  UserMetricService: { getLatestWeightKg: jest.fn() },
}));

type InsightsCall = (
  rawWeightPoints: unknown[],
  trendWeightPoints: unknown[],
  fatPoints: unknown[],
  nutritionDaily: unknown[],
  heightCm: number,
  startDate: number,
  endDate: number,
  isImperial: boolean,
  useEffectiveNutritionDays: boolean
) => Promise<{ statisticalTdee: number | null; tdee?: number | null }>;

const calculateInsights = (
  ProgressService as unknown as { calculateInsights: InsightsCall }
).calculateInsights.bind(ProgressService);

const startDate = new Date(2026, 0, 1).getTime();
const endDate = new Date(2026, 1, 1).getTime();

async function insightsFor({ heightCm, weightKg }: { heightCm: number; weightKg: number | null }) {
  (SettingsService.get as jest.Mock).mockImplementation(
    settingsGetMock({ useBfForCalculations: false })
  );
  jest.mocked(NutritionGoalService.getCurrent).mockResolvedValue(null);
  jest.mocked(UserMetricService.getLatestWeightKg).mockResolvedValue(weightKg);

  return calculateInsights([], [], [], [], heightCm, startDate, endDate, false, false);
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(UserService.getCurrentUser).mockResolvedValue(null);
});

describe('ProgressService calculateInsights without a user row', () => {
  it('estimates a statistical TDEE from the weight and height alone', async () => {
    const insights = await insightsFor({ heightCm: 180, weightKg: 80 });

    expect(insights.statisticalTdee).toEqual(expect.any(Number));
    expect(insights.statisticalTdee).toBeGreaterThan(0);
  });

  it('has no TDEE without a weight', async () => {
    const insights = await insightsFor({ heightCm: 180, weightKg: null });

    expect(insights.statisticalTdee).toBeNull();
  });
});
