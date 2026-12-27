import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { NutritionService } from '@/database/services/NutritionService';
import { NutritionTargetService } from '@/database/services/NutritionTargetService';
import { retrieveTodayFood } from '@/services/coachContext/todayFood';
import type { RetrieveRequest } from '@/utils/coachContext/types';
import { coachRules } from '@/utils/rules/coach';

const mockIntuitiveEating = { value: false };
jest.mock('@/database/services/NutritionGoalService', () => ({
  NutritionGoalService: { getCurrent: jest.fn() },
}));

jest.mock('@/database/services/NutritionService', () => ({
  NutritionService: { getDailyNutrients: jest.fn(), getNutritionLogsForDateRange: jest.fn() },
}));

jest.mock('@/database/services/NutritionTargetService', () => ({
  NutritionTargetService: { resolve: jest.fn() },
}));

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    get: jest.fn(async (setting: { type: string; defaultValue: unknown }) =>
      setting.type === 'intuitive_eating_mode' ? mockIntuitiveEating.value : setting.defaultValue
    ),
  },
}));

jest.mock('@/database/repositories/TrainingWeekRepository', () => ({
  TrainingWeekRepository: { activeTrainingWeek: jest.fn().mockResolvedValue(null) },
}));

jest.mock('@/database/repositories/WorkoutTodayRepository', () => ({
  WorkoutTodayRepository: { upcoming: jest.fn().mockResolvedValue([]) },
}));

const NOW = new Date(2026, 11, 3, 18, 0, 0);

const request: RetrieveRequest = {
  message: 'what did I eat today',
  language: 'en-US',
  now: NOW,
  units: 'metric',
  date: null,
  exercise: null,
  embedding: null,
  leavesDevice: false,
};

function log(overrides: {
  date: number;
  type: string;
  name: string;
  nutrients: { calories: number; protein: number; carbs: number; fat: number; fiber: number };
}) {
  return {
    date: overrides.date,
    type: overrides.type,
    getNutrients: jest.fn(async () => ({ ...overrides.nutrients, alcohol: 0 })),
    getDisplayName: jest.fn(async () => overrides.name),
  };
}

const getCurrent = NutritionGoalService.getCurrent as jest.Mock;
const resolve = NutritionTargetService.resolve as jest.Mock;
const getDaily = NutritionService.getDailyNutrients as jest.Mock;
const getLogs = NutritionService.getNutritionLogsForDateRange as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  mockIntuitiveEating.value = false;
  getCurrent.mockResolvedValue({ eatingPhase: 'maintain' });
  resolve.mockResolvedValue({
    totalCalories: 2200,
    protein: 160,
    carbs: 200,
    fats: 70,
    fiber: 30,
  });
  getDaily.mockResolvedValue({ calories: 500, protein: 40, carbs: 60, fat: 15, fiber: 10 });
  getLogs.mockResolvedValue([]);
});

describe('retrieveTodayFood', () => {
  it('returns null in intuitive eating mode', async () => {
    mockIntuitiveEating.value = true;

    await expect(retrieveTodayFood(request)).resolves.toBeNull();
    expect(getDaily).not.toHaveBeenCalled();
  });

  it('says nothing is logged, with targets, when there are no logs', async () => {
    getDaily.mockResolvedValue({ calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 });

    const block = await retrieveTodayFood(request);

    expect(block?.short).toContain('nothing logged yet. Targets: 2200 kcal');
    expect(block?.long).toContain('nothing logged yet.');
    expect(block?.sources.long).toEqual({ kind: 'foodToday', itemized: false });
  });

  it('lists the newest items last, with net carbs, and caps by the retrieval count', async () => {
    const logs = [
      log({
        date: new Date(2026, 11, 3, 8).getTime(),
        type: 'breakfast',
        name: 'Oats',
        nutrients: { calories: 350, protein: 12, carbs: 60, fat: 6, fiber: 8 },
      }),
      log({
        date: new Date(2026, 11, 3, 13).getTime(),
        type: 'lunch',
        name: 'Chicken rice',
        nutrients: { calories: 620, protein: 45, carbs: 70, fat: 14, fiber: 2 },
      }),
    ];
    getLogs.mockResolvedValue([logs[1], logs[0]]);

    const block = await retrieveTodayFood(request);

    expect(block?.long).toContain(
      '- breakfast: Oats, 350 kcal, protein 12 g, carbs 52 g net, fat 6 g.'
    );
    expect(block?.long.indexOf('Oats')).toBeLessThan(block?.long.indexOf('Chicken rice') ?? 0);
    expect(logs[0].getDisplayName).toHaveBeenCalledTimes(1);
    expect(block?.sources).toEqual({
      short: { kind: 'foodToday', itemized: false },
      long: { kind: 'foodToday', itemized: true },
    });
  });

  it('decrypts only the logs it shows, never the ones it omits', async () => {
    const max = coachRules.retrieval.foodDayMaxItems;
    const logs = Array.from({ length: max + 3 }, (_, index) =>
      log({
        date: new Date(2026, 11, 3, 6 + index).getTime(),
        type: 'snack',
        name: `Item ${index}`,
        nutrients: { calories: 100, protein: 5, carbs: 10, fat: 2, fiber: 1 },
      })
    );
    getLogs.mockResolvedValue([...logs].reverse());

    await retrieveTodayFood(request);

    expect(logs.filter((entry) => entry.getNutrients.mock.calls.length > 0)).toHaveLength(max);
    expect(logs[0].getNutrients).not.toHaveBeenCalled();
    expect(logs[0].getDisplayName).not.toHaveBeenCalled();
  });

  it('keeps the totals when the item read fails', async () => {
    getLogs.mockRejectedValue(new Error('database reset'));
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

    const block = await retrieveTodayFood(request);

    expect(block?.short).toContain('Nutrition today');
    expect(block?.long).toBe(block?.short);
    warn.mockRestore();
  });
});
