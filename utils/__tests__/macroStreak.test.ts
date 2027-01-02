import { MACRO_STREAK_BEST, MACRO_STREAK_STATE } from '@/constants/misc';
import { NutritionService } from '@/database/services/NutritionService';
import { utcDayKeyFromLocalDate } from '@/utils/calendarDate';
import { mirrorDayStart } from '@/utils/__tests__/mirrorDayStart';
import { getMacroStreak } from '@/utils/macroStreak';
import { invalidateMacroStreakCache } from '@/utils/macroStreakCache';

jest.mock('@react-native-async-storage/async-storage', () => {
  const storageData: Record<string, string> = {};
  return {
    __esModule: true,
    default: {
      removeItem: jest.fn((key: string) => {
        delete storageData[key];
        return Promise.resolve();
      }),
      getItem: jest.fn((key: string) => Promise.resolve(storageData[key] ?? null)),
      setItem: jest.fn((key: string, value: string) => {
        storageData[key] = value;
        return Promise.resolve();
      }),
      clear: jest.fn(() => {
        Object.keys(storageData).forEach((k) => delete storageData[k]);
        return Promise.resolve();
      }),
    },
  };
});

jest.mock('@/database/services/NutritionService', () => ({
  NutritionService: { getMacroLoggingStreak: jest.fn() },
}));

const mockStorage = require('@react-native-async-storage/async-storage').default;
const mockGetStreak = NutritionService.getMacroLoggingStreak as jest.Mock;

const NOON_DAY_1 = new Date('2026-06-15T12:00:00').getTime();
const NOON_DAY_2 = new Date('2026-06-16T12:00:00').getTime();
const NOON_DAY_3 = new Date('2026-06-17T12:00:00').getTime();

describe('utils/macroStreak', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await mockStorage.clear();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('computes and persists the streak on the first read of a day', async () => {
    jest.setSystemTime(NOON_DAY_1);
    mockGetStreak.mockResolvedValue(5);

    const result = await getMacroStreak();

    expect(result).toEqual({ currentStreak: 5, bestStreak: 5 });
    expect(mockGetStreak).toHaveBeenCalledTimes(1);
    const persisted = JSON.parse(mockStorage.setItem.mock.calls[0][1]);
    expect(persisted.currentStreak).toBe(5);
    expect(persisted).not.toHaveProperty('bestStreak');
    expect(mockStorage.setItem.mock.calls[0][0]).toBe(MACRO_STREAK_STATE);
  });

  it('keeps the best streak after the cached state is invalidated', async () => {
    jest.setSystemTime(NOON_DAY_1);
    mockGetStreak.mockResolvedValue(30);
    await getMacroStreak();

    jest.setSystemTime(NOON_DAY_2);
    mockGetStreak.mockResolvedValue(3);
    await getMacroStreak();

    await mockStorage.removeItem(MACRO_STREAK_STATE);
    mockGetStreak.mockResolvedValue(4);

    expect(await getMacroStreak()).toEqual({ currentStreak: 4, bestStreak: 30 });
  });

  it('returns the cached value without recomputing on a second read the same day', async () => {
    jest.setSystemTime(NOON_DAY_1);
    mockGetStreak.mockResolvedValue(5);
    await getMacroStreak();

    mockGetStreak.mockResolvedValue(999);
    const result = await getMacroStreak();

    expect(result).toEqual({ currentStreak: 5, bestStreak: 5 });
    expect(mockGetStreak).toHaveBeenCalledTimes(1);
  });

  it('keeps the best streak when a new day has a shorter current streak', async () => {
    jest.setSystemTime(NOON_DAY_1);
    mockGetStreak.mockResolvedValue(8);
    await getMacroStreak();

    jest.setSystemTime(NOON_DAY_2);
    mockGetStreak.mockResolvedValue(2);
    const result = await getMacroStreak();

    expect(result).toEqual({ currentStreak: 2, bestStreak: 8 });
  });

  it('promotes the best streak when a new day exceeds it', async () => {
    jest.setSystemTime(NOON_DAY_1);
    mockGetStreak.mockResolvedValue(3);
    await getMacroStreak();

    jest.setSystemTime(NOON_DAY_3);
    mockGetStreak.mockResolvedValue(10);
    const result = await getMacroStreak();

    expect(result).toEqual({ currentStreak: 10, bestStreak: 10 });
  });

  it('recomputes when stored state is corrupt', async () => {
    jest.setSystemTime(NOON_DAY_1);
    await mockStorage.setItem(MACRO_STREAK_STATE, 'not-json');
    mockGetStreak.mockResolvedValue(4);

    const result = await getMacroStreak();

    expect(result).toEqual({ currentStreak: 4, bestStreak: 4 });
    expect(mockGetStreak).toHaveBeenCalledTimes(1);
  });

  it('writes the state without a best streak and keeps the best in its own store', async () => {
    jest.setSystemTime(NOON_DAY_1);
    mockGetStreak.mockResolvedValue(6);
    await getMacroStreak();

    const persisted = JSON.parse(await mockStorage.getItem(MACRO_STREAK_STATE));
    expect(persisted).toEqual({
      computedDayKey: expect.any(Number),
      dayStartMinutes: 0,
      currentStreak: 6,
    });
    expect(await mockStorage.getItem(MACRO_STREAK_BEST)).toBe('6');
  });

  it('recomputes when the day start changes within the same day', async () => {
    jest.setSystemTime(NOON_DAY_1);
    mockGetStreak.mockResolvedValueOnce(2).mockResolvedValueOnce(3);
    await getMacroStreak();

    mirrorDayStart(360);
    const result = await getMacroStreak();
    mirrorDayStart(0);

    expect(result.currentStreak).toBe(3);
  });

  it('folds a legacy bestStreak from the state into the best store once', async () => {
    jest.setSystemTime(NOON_DAY_2);
    const todayKey = utcDayKeyFromLocalDate(new Date(NOON_DAY_2));
    await mockStorage.setItem(
      MACRO_STREAK_STATE,
      JSON.stringify({ computedDayKey: todayKey, currentStreak: 2, bestStreak: 12 })
    );
    await mockStorage.setItem(MACRO_STREAK_BEST, '5');

    const result = await getMacroStreak();

    expect(result).toEqual({ currentStreak: 2, bestStreak: 12 });
    expect(await mockStorage.getItem(MACRO_STREAK_BEST)).toBe('12');
    expect(mockGetStreak).not.toHaveBeenCalled();
  });

  it('does not lower the best store when a legacy bestStreak is smaller', async () => {
    jest.setSystemTime(NOON_DAY_1);
    await mockStorage.setItem(
      MACRO_STREAK_STATE,
      JSON.stringify({ computedDayKey: 1, currentStreak: 1, bestStreak: 3 })
    );
    await mockStorage.setItem(MACRO_STREAK_BEST, '9');
    mockGetStreak.mockResolvedValue(1);

    const result = await getMacroStreak();

    expect(result).toEqual({ currentStreak: 1, bestStreak: 9 });
    expect(await mockStorage.getItem(MACRO_STREAK_BEST)).toBe('9');
  });

  it('never writes a best lower than the stored one', async () => {
    jest.setSystemTime(NOON_DAY_1);
    await mockStorage.setItem(MACRO_STREAK_BEST, '20');
    mockGetStreak.mockResolvedValue(4);
    mockStorage.setItem.mockClear();

    await getMacroStreak();

    const bestWrites = mockStorage.setItem.mock.calls.filter(
      ([key]: [string]) => key === MACRO_STREAK_BEST
    );
    expect(bestWrites).toHaveLength(0);
  });

  it('invalidateMacroStreakCache removes the state key', async () => {
    await mockStorage.setItem(MACRO_STREAK_STATE, '{}');
    await mockStorage.setItem(MACRO_STREAK_BEST, '7');

    await invalidateMacroStreakCache();

    expect(mockStorage.removeItem).toHaveBeenCalledWith(MACRO_STREAK_STATE);
    expect(await mockStorage.getItem(MACRO_STREAK_BEST)).toBe('7');
  });

  it('invalidateMacroStreakCache never throws when storage rejects', async () => {
    mockStorage.removeItem.mockRejectedValueOnce(new Error('storage full'));

    await expect(invalidateMacroStreakCache()).resolves.toBeUndefined();
  });
});
