import { getNutritionDayCoverage } from '@/database/nutritionDayCoverage';
import { NutritionService } from '@/database/services/NutritionService';
import { SettingsService } from '@/database/services/SettingsService';
import { retrieveFoodHistory } from '@/services/coachContext/foodHistory';
import type { DateReference, RetrieveRequest } from '@/utils/coachContext/types';
import { settingsGetMock } from '@/database/services/__tests__/settingsGetMock';
import { SETTINGS } from '@/constants/settingDefinitions';

const mockIntuitiveEating = { value: false };
jest.mock('@/database/nutritionDayCoverage', () => ({
  getNutritionDayCoverage: jest.fn(),
}));

jest.mock('@/database/services/NutritionService', () => ({
  NutritionService: { getNutritionLogsForDateRange: jest.fn() },
}));

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    get: jest.fn(async (setting: { type: string; defaultValue: unknown }) =>
      setting.type === 'intuitive_eating_mode' ? mockIntuitiveEating.value : setting.defaultValue
    ),
  },
}));

const NOW = new Date(2026, 11, 3, 18, 0, 0);

function makeRequest(date: DateReference | null): RetrieveRequest {
  return {
    message: 'food',
    language: 'en-US',
    now: NOW,
    units: 'metric',
    date,
    exercise: null,
    embedding: null,
    leavesDevice: true,
  };
}

function log(
  day: number,
  type: string,
  name: string,
  calories: number,
  carbs: number,
  fiber: number
) {
  return {
    date: new Date(2026, 11, day, type === 'dinner' ? 19 : 12).getTime(),
    timezone: null,
    type,
    getNutrients: jest.fn(async () => ({
      calories,
      protein: 20,
      carbs,
      fat: 10,
      fiber,
      alcohol: 0,
    })),
    getDisplayName: jest.fn(async () => name),
  };
}

const getHistoryDays = SettingsService.get as jest.Mock;
const getLogs = NutritionService.getNutritionLogsForDateRange as jest.Mock;
const coverage = getNutritionDayCoverage as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  const settingValues = settingsGetMock({ nutritionLogHistoryDays: '30' });
  getHistoryDays.mockImplementation((setting: { type: string; defaultValue: unknown }) =>
    setting.type === 'intuitive_eating_mode'
      ? Promise.resolve(mockIntuitiveEating.value)
      : settingValues(setting)
  );
  mockIntuitiveEating.value = false;
  coverage.mockResolvedValue({ effectiveDayCount: 2 });
});

describe('retrieveFoodHistory', () => {
  it('sends nothing rather than a total that misses an entry it could not decrypt', async () => {
    const broken = log(2, 'dinner', 'Rice', 400, 80, 2);
    broken.getNutrients.mockRejectedValue(new Error('cannot decrypt'));
    getLogs.mockResolvedValue([log(2, 'lunch', 'Oats', 300, 50, 8), broken]);

    await expect(retrieveFoodHistory(makeRequest(null))).rejects.toThrow('cannot decrypt');
  });

  it('sends nothing to a cloud AI when the history setting is off', async () => {
    getHistoryDays.mockImplementation(settingsGetMock({ nutritionLogHistoryDays: 'none' }));

    await expect(retrieveFoodHistory(makeRequest(null))).resolves.toBeNull();
    expect(getLogs).not.toHaveBeenCalled();
  });

  it('returns null in intuitive eating mode', async () => {
    mockIntuitiveEating.value = true;

    await expect(retrieveFoodHistory(makeRequest(null))).resolves.toBeNull();
  });

  it('averages a date range over days with food and lists each day', async () => {
    getLogs.mockResolvedValue([
      log(1, 'lunch', 'Rice', 1000, 100, 10),
      log(1, 'dinner', 'Fish', 1000, 100, 10),
      log(3, 'lunch', 'Pasta', 2000, 200, 20),
    ]);

    const block = await retrieveFoodHistory(
      makeRequest({
        kind: 'range',
        from: new Date(2026, 11, 1),
        to: new Date(2026, 11, 3),
      })
    );

    expect(block?.short).toContain('Average per day over 2 days with food: 2000 kcal');
    expect(block?.long).toContain('- 2026-12-01 Tue: 2000 kcal, protein 40 g, carbs 180 g net.');
    expect(block?.long).toContain('- 2026-12-03 Thu: 2000 kcal, protein 20 g, carbs 180 g net.');
    expect(block?.sources).toEqual({
      short: { kind: 'foodDays', from: '2026-12-01', to: '2026-12-03', days: 2 },
      long: { kind: 'foodDays', from: '2026-12-01', to: '2026-12-03', days: 2 },
    });
  });

  it('uses the default recent window when no date is given', async () => {
    getLogs.mockResolvedValue([]);

    const block = await retrieveFoodHistory(makeRequest(null));

    expect(block?.short).toContain('No food logged in these days.');
    const [from, to] = getLogs.mock.calls[0];
    expect(to.getDate()).toBe(3);
    expect(from.getDate()).toBe(27);
  });

  it('lists one day with its items, newest last', async () => {
    getLogs.mockResolvedValue([
      log(2, 'dinner', 'Salmon', 700, 20, 2),
      log(2, 'lunch', 'Pasta', 900, 150, 5),
    ]);
    coverage.mockResolvedValue({ effectiveDayCount: 1 });

    const block = await retrieveFoodHistory(
      makeRequest({ kind: 'day', day: new Date(2026, 11, 2) })
    );

    expect(block?.short).toContain('Food eaten on 2026-12-02 Wed');
    expect(block?.short).toContain('- Total: 1600 kcal, protein 40 g, carbs 163 g net.');
    expect(block?.long.indexOf('Salmon')).toBeGreaterThan(block?.long.indexOf('Pasta') ?? 0);
    expect(block?.sources).toEqual({
      short: { kind: 'foodDay', day: '2026-12-02', itemized: false },
      long: { kind: 'foodDay', day: '2026-12-02', itemized: true },
    });
  });

  it('sends nothing for a day older than the history setting allows', async () => {
    getHistoryDays.mockImplementation(settingsGetMock({ nutritionLogHistoryDays: '7' }));

    await expect(
      retrieveFoodHistory(makeRequest({ kind: 'day', day: new Date(2026, 10, 20) }))
    ).resolves.toBeNull();
    expect(getLogs).not.toHaveBeenCalled();
  });

  it('cuts a range back to the days the history setting allows', async () => {
    getHistoryDays.mockImplementation(settingsGetMock({ nutritionLogHistoryDays: '7' }));
    getLogs.mockResolvedValue([]);

    await retrieveFoodHistory(
      makeRequest({ kind: 'range', from: new Date(2026, 10, 1), to: new Date(2026, 11, 3) })
    );

    const [from, to] = getLogs.mock.calls[0];
    expect(from.getMonth()).toBe(10);
    expect(from.getDate()).toBe(27);
    expect(to.getDate()).toBe(3);
  });

  it('keeps the default window inside a shorter history setting', async () => {
    getHistoryDays.mockImplementation(settingsGetMock({ nutritionLogHistoryDays: '7' }));
    getLogs.mockResolvedValue([]);

    await retrieveFoodHistory(makeRequest(null));

    expect(getLogs.mock.calls[0][0].getDate()).toBe(27);
  });

  it('ignores the history setting for AI on the phone', async () => {
    getHistoryDays.mockImplementation(settingsGetMock({ nutritionLogHistoryDays: 'none' }));
    getLogs.mockResolvedValue([]);

    const block = await retrieveFoodHistory({
      ...makeRequest({ kind: 'day', day: new Date(2026, 10, 20) }),
      leavesDevice: false,
    });

    expect(getHistoryDays).not.toHaveBeenCalledWith(SETTINGS.nutritionLogHistoryDays);
  });

  it('rejects when the food read fails, for the assembler to report', async () => {
    getLogs.mockRejectedValue(new Error('database reset'));

    await expect(retrieveFoodHistory(makeRequest(null))).rejects.toThrow('database reset');
  });
});
