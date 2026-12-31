import AsyncStorage from '@react-native-async-storage/async-storage';

import { MACRO_STREAK_STATE } from '@/constants/misc';
import { database } from '@/database/database-instance';
import { encryptNutritionLogSnapshot } from '@/database/encryptionHelpers';
import { KEEP_MEAL_TYPES } from '@/database/models/mealTypeTarget';
import type NutritionLog from '@/database/models/NutritionLog';
import type { MealType } from '@/database/models/NutritionLog';
import {
  NutritionService,
  scaleMealNutritionLogsToTotalGrams,
} from '@/database/services/NutritionService';
import {
  utcDayKeyFromLocalDate,
  utcNormalizedDayKey,
  wallClockDateInTimezone,
} from '@/utils/calendarDate';
import { deleteFoodImage } from '@/utils/foodImageFiles';
import { widgetEvents } from '@/utils/widgetEvents';
import { validateMealPrepDiaryRestore } from '@/services/mealPrepLedger';
import { isMealPrepGroupId, mealPrepGroupId } from '@/utils/mealPrepGroupId';

const mockExportLog = jest.fn();
const mockExportLogs = jest.fn();
const mockRemoveLogs = jest.fn();

jest.mock('@nozbe/watermelondb', () => ({
  Q: {
    where: jest.fn((field: string, condition: unknown) => ({ field, condition })),
    eq: jest.fn((value: unknown) => value),
    gte: jest.fn((value: unknown) => ({ kind: 'gte', value })),
    oneOf: jest.fn((values: unknown[]) => ({ kind: 'oneOf', values })),
    lt: jest.fn((value: unknown) => ({ kind: 'lt', value })),
    sortBy: jest.fn((field: string, direction: string) => ({ kind: 'sortBy', field, direction })),
    skip: jest.fn((count: number) => ({ kind: 'skip', count })),
    take: jest.fn((count: number) => ({ kind: 'take', count })),
    asc: 'asc',
    desc: 'desc',
  },
}));

jest.mock('@/database/database-instance', () => ({
  database: {
    get: jest.fn(),
    write: jest.fn(async (callback: () => Promise<void>) => callback()),
    batch: jest.fn(async () => undefined),
  },
}));

jest.mock(
  '@/services/mealPrepLedger',
  () => ({ validateMealPrepDiaryRestore: jest.fn().mockResolvedValue(undefined) }),
  { virtual: true }
);

jest.mock('@/utils/widgetEvents', () => ({
  widgetEvents: { emitNutritionWidgetUpdate: jest.fn() },
}));

jest.mock('@/services/healthConnectNutrition', () => ({
  writeNutritionLogToHealthConnect: jest.fn(),
}));

jest.mock('@/services/nutritionHealthExport', () => ({
  exportLogToHealthPlatform: (...args: unknown[]) => mockExportLog(...args),
  exportLogsToHealthPlatform: (...args: unknown[]) => mockExportLogs(...args),
  removeLogsFromHealthPlatform: (...args: unknown[]) => mockRemoveLogs(...args),
}));

jest.mock('@/database/services/MealService', () => ({
  MealService: { createMealFromFoods: jest.fn(async () => ({})) },
}));

jest.mock('@/database/encryptionHelpers', () => ({
  decryptNumber: jest.fn(),
  encryptNumber: jest.fn(),
  encryptNutritionLogSnapshot: jest.fn(),
  encryptNutritionLogSnapshotPatch: jest.fn(async (patch: unknown) => patch),
}));

jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/utils/foodImageFiles', () => ({
  ...jest.requireActual('@/utils/foodImageFiles'),
  deleteFoodImage: jest.fn(async () => undefined),
}));

jest.mock('@/database/nutritionDayCoverage', () => ({
  getNutritionDayCoverage: jest.fn(),
  loggedOrFastedDayKeys: jest.fn(),
}));

jest.mock('@/constants/database', () => ({
  REPAIR_DESCRIPTORS: { nutritionLogs: 'nutritionLogs' },
}));

jest.mock('@/database/services/DatabaseRepairService', () => ({
  DatabaseRepairService: {},
  withRepair: jest.fn((_descriptors: unknown, run: () => unknown) => run()),
}));

jest.mock('@/lang/lang', () => ({ __esModule: true, default: { t: (key: string) => key } }));

const mockDatabase = database as jest.Mocked<typeof database>;

type LogOverrides = Partial<{
  id: string;
  date: number;
  timezone: string | null;
  type: string;
  amount: number;
  portionId: string;
  enteredUnit: string;
  enteredAmount: number;
  snapshotBasis: 'per_100g' | 'per_serving';
  groupId: string;
  loggedMealName: string;
  externalId: string;
  calories: number;
}>;

function mockLog(overrides: LogOverrides = {}): NutritionLog {
  const {
    id = 'log-1',
    date = Date.UTC(2026, 6, 14, 8, 30),
    timezone = '+00:00',
    type = 'breakfast',
    amount = 100,
    portionId,
    enteredUnit,
    enteredAmount,
    snapshotBasis = 'per_100g',
    groupId,
    loggedMealName,
    externalId,
    calories = 250,
  } = overrides;

  return {
    id,
    foodId: `food-${id}`,
    date,
    timezone,
    type,
    amount,
    portionId,
    enteredUnit,
    enteredAmount,
    externalId,
    loggedFoodNameRaw: `cipher-name-${id}`,
    loggedCaloriesRaw: `cipher-cal-${id}`,
    loggedProteinRaw: `cipher-pro-${id}`,
    loggedCarbsRaw: `cipher-carb-${id}`,
    loggedFatRaw: `cipher-fat-${id}`,
    loggedFiberRaw: `cipher-fib-${id}`,
    loggedMicrosRaw: `cipher-mic-${id}`,
    loggedNutriscore: 'b',
    loggedEcoscore: 'c',
    loggedNovaGroup: 3,
    snapshotBasis,
    groupId,
    loggedMealName,
    getNutrients: jest.fn().mockResolvedValue({
      calories,
      protein: 0,
      carbs: 0,
      fat: 0,
      fiber: 0,
      alcohol: 0,
    }),
  } as unknown as NutritionLog;
}

function captureCreatedRecords() {
  const created: Record<string, unknown>[] = [];
  const prepareCreate = jest.fn((callback: (record: Record<string, unknown>) => void) => {
    const record: Record<string, unknown> = {};
    callback(record);
    created.push(record);
    return record;
  });

  mockDatabase.get.mockReturnValue({ prepareCreate } as any);
  return { created, prepareCreate };
}

function capturePreparedUpdate(log: NutritionLog) {
  const draft: Record<string, unknown> = {};
  (log as unknown as { prepareUpdate: jest.Mock }).prepareUpdate = jest.fn(
    (callback: (record: Record<string, unknown>) => void) => {
      callback(draft);
      return draft;
    }
  );

  return draft;
}

describe('NutritionService.transferNutritionLogs (copy, keeping meals)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('keeps each log on its own meal type instead of forcing a single one', async () => {
    const { created } = captureCreatedRecords();

    await NutritionService.transferNutritionLogs(
      [
        mockLog({ id: 'a', type: 'breakfast' }),
        mockLog({ id: 'b', type: 'dinner' }),
        mockLog({ id: 'c', type: 'snack' }),
      ],
      'copy',
      new Date(2026, 7, 1),
      KEEP_MEAL_TYPES
    );

    expect(created.map((r) => r.type)).toEqual(['breakfast', 'dinner', 'snack']);
  });

  it('preserves groupId and loggedMealName so grouped meals survive the copy', async () => {
    const { created } = captureCreatedRecords();

    await NutritionService.transferNutritionLogs(
      [
        mockLog({ id: 'a', groupId: 'group-1', loggedMealName: 'Chicken bowl' }),
        mockLog({ id: 'b', groupId: 'group-1', loggedMealName: 'Chicken bowl' }),
      ],
      'copy',
      new Date(2026, 7, 1),
      KEEP_MEAL_TYPES
    );

    expect(created.map((r) => r.groupId)).toEqual(['group-1', 'group-1']);
    expect(created.map((r) => r.loggedMealName)).toEqual(['Chicken bowl', 'Chicken bowl']);
  });

  it('copies the encrypted snapshot fields verbatim (no re-encryption)', async () => {
    const { created } = captureCreatedRecords();
    const source = mockLog({ id: 'a' });

    await NutritionService.transferNutritionLogs(
      [source],
      'copy',
      new Date(2026, 7, 1),
      KEEP_MEAL_TYPES
    );

    expect(created[0]).toMatchObject({
      loggedFoodNameRaw: source.loggedFoodNameRaw,
      loggedCaloriesRaw: source.loggedCaloriesRaw,
      loggedProteinRaw: source.loggedProteinRaw,
      loggedCarbsRaw: source.loggedCarbsRaw,
      loggedFatRaw: source.loggedFatRaw,
      loggedFiberRaw: source.loggedFiberRaw,
      loggedMicrosRaw: source.loggedMicrosRaw,
      snapshotBasis: source.snapshotBasis,
    });
  });

  it('gives a copy its changed portion and leaves the others as logged', async () => {
    const { created } = captureCreatedRecords();

    await NutritionService.transferNutritionLogs(
      [mockLog({ id: 'a', amount: 100 }), mockLog({ id: 'b', amount: 100 })],
      'copy',
      new Date(2026, 7, 1),
      KEEP_MEAL_TYPES,
      undefined,
      new Map([
        [
          'b',
          { amount: 250, portionId: undefined, enteredUnit: undefined, enteredAmount: undefined },
        ],
      ])
    );

    expect(created.map((r) => r.amount)).toEqual([100, 250]);
  });

  it('does not carry over externalId — a copy is not the same external record', async () => {
    const { created } = captureCreatedRecords();

    await NutritionService.transferNutritionLogs(
      [mockLog({ id: 'a', externalId: 'health-connect-123' })],
      'copy',
      new Date(2026, 7, 1),
      KEEP_MEAL_TYPES
    );

    expect(created[0].externalId).toBeUndefined();
  });

  it('lands on the target day while preserving each source time-of-day', async () => {
    const { created } = captureCreatedRecords();
    const targetDate = new Date(2026, 7, 1);
    const breakfast = mockLog({ id: 'a', date: Date.UTC(2026, 6, 14, 8, 30), timezone: '+00:00' });
    const dinner = mockLog({ id: 'b', date: Date.UTC(2026, 6, 14, 19, 45), timezone: '+00:00' });

    await NutritionService.transferNutritionLogs(
      [breakfast, dinner],
      'copy',
      targetDate,
      KEEP_MEAL_TYPES
    );

    const [copiedBreakfast, copiedDinner] = created.map((r) => r.date as number);

    const targetDayKey = utcDayKeyFromLocalDate(targetDate);
    expect(utcNormalizedDayKey(copiedBreakfast, created[0].timezone as string)).toBe(targetDayKey);
    expect(utcNormalizedDayKey(copiedDinner, created[1].timezone as string)).toBe(targetDayKey);

    const breakfastWallClock = wallClockDateInTimezone(breakfast.date, breakfast.timezone);
    const dinnerWallClock = wallClockDateInTimezone(dinner.date, dinner.timezone);
    expect(new Date(copiedBreakfast).getHours()).toBe(breakfastWallClock.getHours());
    expect(new Date(copiedDinner).getHours()).toBe(dinnerWallClock.getHours());
    expect(copiedBreakfast).not.toBe(copiedDinner);
  });

  it('preserves the source wall-clock time when its stored timezone differs from the target', async () => {
    const { created } = captureCreatedRecords();
    const source = mockLog({
      date: Date.UTC(2026, 6, 14, 13, 15),
      timezone: '+05:30',
    });

    await NutritionService.transferNutritionLogs(
      [source],
      'copy',
      new Date(2026, 7, 1),
      KEEP_MEAL_TYPES
    );

    const copiedWallClock = wallClockDateInTimezone(
      created[0].date as number,
      created[0].timezone as string
    );
    expect(copiedWallClock.getHours()).toBe(18);
    expect(copiedWallClock.getMinutes()).toBe(45);
  });

  it('returns the number of logs created and refreshes the widget', async () => {
    captureCreatedRecords();

    const count = await NutritionService.transferNutritionLogs(
      [mockLog({ id: 'a' }), mockLog({ id: 'b' })],
      'copy',
      new Date(2026, 7, 1),
      KEEP_MEAL_TYPES
    );

    expect(count).toBe(2);
    expect(widgetEvents.emitNutritionWidgetUpdate).toHaveBeenCalledTimes(1);
  });

  it('opens no write and fires no widget event for an empty selection', async () => {
    captureCreatedRecords();

    const count = await NutritionService.transferNutritionLogs(
      [],
      'copy',
      new Date(2026, 7, 1),
      KEEP_MEAL_TYPES
    );

    expect(count).toBe(0);
    expect(mockDatabase.write).not.toHaveBeenCalled();
    expect(widgetEvents.emitNutritionWidgetUpdate).not.toHaveBeenCalled();
  });
});

describe('NutritionService.getRecentLoggedDays', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  function withLogs(logs: NutritionLog[]) {
    mockDatabase.get.mockReturnValue({
      query: jest.fn().mockReturnValue({ fetch: jest.fn().mockResolvedValue(logs) }),
    } as any);
  }

  function logDaysAgo(
    daysAgo: number,
    id: string,
    calories = 100,
    type: MealType = 'breakfast'
  ): NutritionLog {
    const day = new Date();
    day.setDate(day.getDate() - daysAgo);
    day.setHours(12, 0, 0, 0);
    const offsetMinutes = -day.getTimezoneOffset();
    const sign = offsetMinutes < 0 ? '-' : '+';
    const abs = Math.abs(offsetMinutes);
    const timezone = `${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;

    return mockLog({ id, date: day.getTime(), timezone, calories, type });
  }

  it('buckets logs by day, newest first, with per-day totals', async () => {
    withLogs([
      logDaysAgo(1, 'a', 100),
      logDaysAgo(1, 'b', 250),
      logDaysAgo(3, 'c', 400),
      logDaysAgo(2, 'd', 50),
    ]);

    const days = await NutritionService.getRecentLoggedDays();

    expect(days.map((d) => d.itemCount)).toEqual([2, 1, 1]);
    expect(days.map((d) => d.calories)).toEqual([350, 50, 400]);
    expect(days[0].dayKey).toBeGreaterThan(days[1].dayKey);
    expect(days[1].dayKey).toBeGreaterThan(days[2].dayKey);
  });

  it('buckets an instant by each log stored timezone rather than the device timezone', async () => {
    jest.useFakeTimers({ now: Date.UTC(2026, 7, 3) });
    try {
      const instant = Date.UTC(2026, 7, 2, 0, 30);
      withLogs([
        mockLog({ id: 'east', date: instant, timezone: '+02:00', calories: 100 }),
        mockLog({ id: 'west', date: instant, timezone: '-02:00', calories: 200 }),
      ]);

      const days = await NutritionService.getRecentLoggedDays();

      expect(days).toEqual([
        { dayKey: Date.UTC(2026, 7, 2), itemCount: 1, calories: 100 },
        { dayKey: Date.UTC(2026, 7, 1), itemCount: 1, calories: 200 },
      ]);
    } finally {
      jest.useRealTimers();
    }
  });

  it('respects the limit', async () => {
    const included = [logDaysAgo(1, 'a'), logDaysAgo(2, 'b')];
    const omitted = [logDaysAgo(3, 'c'), logDaysAgo(4, 'd')];
    withLogs([...included, ...omitted]);

    const days = await NutritionService.getRecentLoggedDays(2);

    expect(days).toHaveLength(2);
    for (const log of included) {
      expect(log.getNutrients).toHaveBeenCalledTimes(1);
    }
    for (const log of omitted) {
      expect(log.getNutrients).not.toHaveBeenCalled();
    }
  });

  it('omits the excluded day so the target day never offers to copy itself', async () => {
    const excluded = logDaysAgo(1, 'a');
    withLogs([excluded, logDaysAgo(2, 'b')]);

    const days = await NutritionService.getRecentLoggedDays(14, 60, {
      excludeDayKey: utcNormalizedDayKey(excluded.date, excluded.timezone),
    });

    expect(days).toHaveLength(1);
    expect(days[0].dayKey).not.toBe(utcNormalizedDayKey(excluded.date, excluded.timezone));
    expect(excluded.getNutrients).not.toHaveBeenCalled();
  });

  it('returns nothing when no days have logs', async () => {
    withLogs([]);

    expect(await NutritionService.getRecentLoggedDays()).toEqual([]);
  });

  it('counts only the chosen meal type when one is given', async () => {
    withLogs([
      logDaysAgo(1, 'breakfast-a', 100),
      logDaysAgo(1, 'lunch-a', 900, 'lunch'),
      logDaysAgo(2, 'lunch-b', 700, 'lunch'),
      logDaysAgo(3, 'dinner-a', 500, 'dinner'),
    ]);

    const days = await NutritionService.getRecentLoggedDays(14, 60, { mealType: 'lunch' });

    expect(days.map((d) => d.itemCount)).toEqual([1, 1]);
    expect(days.map((d) => d.calories)).toEqual([900, 700]);
  });

  it('drops a day that has only other meal types when filtering', async () => {
    withLogs([logDaysAgo(1, 'breakfast-a'), logDaysAgo(2, 'dinner-a', 100, 'dinner')]);

    expect(await NutritionService.getRecentLoggedDays(14, 60, { mealType: 'snack' })).toEqual([]);
  });
});

describe('NutritionService.normalizeAiMealIngredients', () => {
  function wireFoods(rows: Record<string, unknown>[]) {
    const fetch = jest.fn().mockResolvedValue(rows);
    const query = jest.fn(() => ({ fetch }));
    const find = jest.fn(async (id: string) => {
      const row = rows.find((food) => food.id === id);
      if (!row) {
        throw new Error(`Record ${id} not found`);
      }

      return row;
    });

    mockDatabase.get.mockReturnValue({ find, query } as any);
    return { find, query };
  }

  const ingredient = (foodId: string | undefined, grams = 100) => ({
    kcal: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
    fiber: 0,
    grams,
    ...(foodId ? { foodId } : {}),
  });

  const storedFood = (id: string) => ({
    id,
    calories: 100,
    protein: 10,
    carbs: 20,
    fat: 5,
    fiber: 2,
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('resolves every ingredient with a single batched query, never a find() per row', async () => {
    const rows = Array.from({ length: 50 }, (_, index) => storedFood(`food-${index}`));
    const { find, query } = wireFoods(rows);

    const result = await NutritionService.normalizeAiMealIngredients(
      rows.map((food) => ingredient(food.id))
    );

    expect(query).toHaveBeenCalledTimes(1);
    expect(find).not.toHaveBeenCalled();
    expect(result).toHaveLength(50);
    expect(result[0]).toMatchObject({ kcal: 100, protein: 10, carbs: 20, fat: 5, fiber: 2 });
  });

  it('collapses duplicate food ids into one set of query parameters', async () => {
    const { query } = wireFoods([storedFood('food-1')]);

    await NutritionService.normalizeAiMealIngredients([
      ingredient('food-1'),
      ingredient('food-1'),
      ingredient('food-1'),
    ]);

    expect(JSON.stringify(query.mock.calls[0])).toContain('"values":["food-1"]');
  });

  it('strips the foodId of a genuinely missing food while leaving its neighbours linked', async () => {
    wireFoods([storedFood('food-known')]);

    const [known, missing] = await NutritionService.normalizeAiMealIngredients([
      ingredient('food-known'),
      ingredient('food-gone'),
    ]);

    expect(known).toMatchObject({ foodId: 'food-known', kcal: 100 });
    expect(missing).not.toHaveProperty('foodId');
  });

  it('rejects when the lookup fails instead of silently unlinking every ingredient', async () => {
    const fetch = jest.fn().mockRejectedValue(new Error('db unavailable'));
    mockDatabase.get.mockReturnValue({ query: jest.fn(() => ({ fetch })) } as any);

    await expect(
      NutritionService.normalizeAiMealIngredients([ingredient('food-1'), ingredient('food-2')])
    ).rejects.toThrow('db unavailable');
  });

  it('issues no query when no ingredient references a stored food', async () => {
    const { query } = wireFoods([]);

    const result = await NutritionService.normalizeAiMealIngredients([ingredient(undefined)]);

    expect(query).not.toHaveBeenCalled();
    expect(result).toEqual([ingredient(undefined)]);
  });
});

describe('NutritionService.logCustomMeal consumedTime', () => {
  const meal = { name: 'Oats', calories: 300, protein: 10, carbs: 50, fat: 5, foodId: 'food-1' };

  afterEach(() => jest.restoreAllMocks());

  it('logs the chosen time of day on the chosen day', async () => {
    const logFoods = jest
      .spyOn(NutritionService, 'logFoods')
      .mockResolvedValue([{} as NutritionLog]);

    await NutritionService.logCustomMeal(meal, new Date(2026, 2, 10, 23, 59), 'breakfast', 100, {
      consumedTime: new Date(2020, 0, 1, 8, 30),
    });

    const consumed = logFoods.mock.calls[0][0][0].date;
    expect([consumed.getFullYear(), consumed.getMonth(), consumed.getDate()]).toEqual([
      2026, 2, 10,
    ]);
    expect([consumed.getHours(), consumed.getMinutes()]).toEqual([8, 30]);
  });

  it('keeps "that day, right now" when no time is given', async () => {
    jest.useFakeTimers().setSystemTime(new Date(2026, 5, 1, 14, 5));
    const logFoods = jest
      .spyOn(NutritionService, 'logFoods')
      .mockResolvedValue([{} as NutritionLog]);

    await NutritionService.logCustomMeal(meal, new Date(2026, 2, 10), 'lunch', 100);

    const consumed = logFoods.mock.calls[0][0][0].date;
    expect([consumed.getMonth(), consumed.getDate()]).toEqual([2, 10]);
    expect([consumed.getHours(), consumed.getMinutes()]).toEqual([14, 5]);
    jest.useRealTimers();
  });
});

describe('NutritionService.groupNutritionLogs', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('files every log under one group, name and meal type in a single batch', async () => {
    const logs = [mockLog({ id: 'a', type: 'breakfast' }), mockLog({ id: 'b', type: 'snack' })];
    const drafts = logs.map(capturePreparedUpdate);

    await NutritionService.groupNutritionLogs(logs, {
      groupId: 'group-new',
      mealName: 'Lunch bowl',
      mealType: 'lunch',
    });

    expect(mockDatabase.write).toHaveBeenCalledTimes(1);
    expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
    expect(mockDatabase.batch).toHaveBeenCalledWith(...drafts);
    for (const draft of drafts) {
      expect(draft).toMatchObject({
        groupId: 'group-new',
        loggedMealName: 'Lunch bowl',
        type: 'lunch',
      });
    }

    expect(widgetEvents.emitNutritionWidgetUpdate).toHaveBeenCalledTimes(1);
  });

  it('leaves the names and meal type alone when only a group id is given (undo of unpack)', async () => {
    const log = mockLog({ id: 'a', loggedMealName: 'Chicken bowl' });
    const draft = capturePreparedUpdate(log);

    await NutritionService.groupNutritionLogs([log], { groupId: 'group-1' });

    expect(draft.groupId).toBe('group-1');
    expect('loggedMealName' in draft).toBe(false);
    expect('type' in draft).toBe(false);
  });

  it('opens no write for an empty selection', async () => {
    await NutritionService.groupNutritionLogs([], { groupId: 'group-1' });

    expect(mockDatabase.write).not.toHaveBeenCalled();
  });
});

describe('NutritionService.ungroupNutritionLogs', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('clears the group id in one batch and keeps the logged meal name', async () => {
    const logs = [
      mockLog({ id: 'a', groupId: 'group-1', loggedMealName: 'Chicken bowl' }),
      mockLog({ id: 'b', groupId: 'group-1', loggedMealName: 'Chicken bowl' }),
    ];
    const drafts = logs.map(capturePreparedUpdate);

    await NutritionService.ungroupNutritionLogs(logs);

    expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
    for (const draft of drafts) {
      expect('groupId' in draft).toBe(true);
      expect(draft.groupId).toBeUndefined();
      expect('loggedMealName' in draft).toBe(false);
    }

    expect(widgetEvents.emitNutritionWidgetUpdate).toHaveBeenCalledTimes(1);
  });
});

describe('NutritionService.transferNutritionLogs (into one meal)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("copies every log into the chosen meal, keeping each log's own time of day", async () => {
    const { created } = captureCreatedRecords();
    const targetDate = new Date(2026, 7, 1);
    const early = mockLog({ id: 'a', type: 'breakfast', date: Date.UTC(2026, 6, 14, 8, 30) });
    const late = mockLog({ id: 'b', type: 'dinner', date: Date.UTC(2026, 6, 14, 19, 45) });

    await NutritionService.transferNutritionLogs([early, late], 'copy', targetDate, 'lunch');

    expect(created.map((r) => r.type)).toEqual(['lunch', 'lunch']);
    created.forEach((record, index) => {
      const source = [early, late][index];
      expect(utcNormalizedDayKey(record.date as number, record.timezone as string)).toBe(
        utcDayKeyFromLocalDate(targetDate)
      );
      const consumed = wallClockDateInTimezone(record.date as number, record.timezone as string);
      const original = wallClockDateInTimezone(source.date, source.timezone);
      expect(consumed.getHours()).toBe(original.getHours());
      expect(consumed.getMinutes()).toBe(original.getMinutes());
    });

    expect(created[0].date).not.toBe(created[1].date);
  });

  it('moves every log into the chosen meal, updating the rows in place', async () => {
    const breakfast = mockLog({ id: 'a', type: 'breakfast' });
    const dinner = mockLog({ id: 'b', type: 'dinner' });
    const drafts = [breakfast, dinner].map(capturePreparedUpdate);

    const count = await NutritionService.transferNutritionLogs(
      [breakfast, dinner],
      'move',
      new Date(2026, 7, 1),
      'snack'
    );

    expect(count).toBe(2);
    expect(drafts.map((draft) => draft.type)).toEqual(['snack', 'snack']);
    expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
    expect(widgetEvents.emitNutritionWidgetUpdate).toHaveBeenCalledTimes(1);
  });
});

describe('NutritionService.transferNutritionLogs (edited time)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it.each(['copy', 'move'] as const)(
    'stores the chosen time on the target day for %s',
    async (mode) => {
      const log = mockLog({ id: 'a', date: Date.UTC(2026, 6, 14, 15, 30), timezone: '+02:00' });
      const targetDate = new Date(2026, 7, 1);
      const original = log.date;
      const { created, prepareCreate } = captureCreatedRecords();
      const updated = capturePreparedUpdate(log);

      await NutritionService.transferNutritionLogs(
        [log],
        mode,
        targetDate,
        'snack',
        new Date(2000, 0, 15, 0, 5)
      );

      const written = mode === 'copy' ? created[0] : updated;
      const expected = new Date(2026, 7, 1, 0, 5);
      expect(written.date).toBe(expected.getTime());
      expect(utcNormalizedDayKey(written.date as number, written.timezone as string)).toBe(
        utcDayKeyFromLocalDate(targetDate)
      );
      expect(written.type).toBe('snack');
      expect(log.date).toBe(original);
      expect(prepareCreate).toHaveBeenCalledTimes(mode === 'copy' ? 1 : 0);
      expect(log.prepareUpdate).toHaveBeenCalledTimes(mode === 'move' ? 1 : 0);
    }
  );

  it.each(['copy', 'move'] as const)(
    'applies one chosen time to every log in a bulk %s and keeps each meal type',
    async (mode) => {
      const breakfast = mockLog({
        id: 'a',
        type: 'breakfast',
        date: Date.UTC(2026, 6, 14, 8, 30),
        timezone: '+02:00',
      });
      const dinner = mockLog({
        id: 'b',
        type: 'dinner',
        date: Date.UTC(2026, 6, 14, 19, 45),
        timezone: '+02:00',
      });
      const targetDate = new Date(2026, 7, 1);
      const { created } = captureCreatedRecords();
      const drafts = [breakfast, dinner].map(capturePreparedUpdate);
      const originals = [breakfast.date, dinner.date];

      await NutritionService.transferNutritionLogs(
        [breakfast, dinner],
        mode,
        targetDate,
        KEEP_MEAL_TYPES,
        new Date(2000, 0, 15, 13, 30)
      );

      const written =
        mode === 'copy' ? created : drafts.map((draft) => draft as Record<string, unknown>);
      const expected = new Date(2026, 7, 1, 13, 30).getTime();
      expect(written).toHaveLength(2);
      expect(written[0].date).toBe(expected);
      expect(written[1].date).toBe(expected);
      for (const record of written) {
        expect(utcNormalizedDayKey(record.date as number, record.timezone as string)).toBe(
          utcDayKeyFromLocalDate(targetDate)
        );
      }
      expect(written[0].type).toBe('breakfast');
      expect(written[1].type).toBe('dinner');
      expect([breakfast.date, dinner.date]).toEqual(originals);
      expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
    }
  );
});

describe('NutritionService.transferNutritionLogs (move, keeping meals)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('moves each log to the target day at its own time of day, keeping its meal type', async () => {
    const targetDate = new Date(2026, 7, 1);
    const breakfast = mockLog({ id: 'a', type: 'breakfast', date: Date.UTC(2026, 6, 14, 8, 30) });
    const dinner = mockLog({ id: 'b', type: 'dinner', date: Date.UTC(2026, 6, 14, 19, 45) });
    const [breakfastDraft, dinnerDraft] = [breakfast, dinner].map(capturePreparedUpdate);

    await NutritionService.transferNutritionLogs(
      [breakfast, dinner],
      'move',
      targetDate,
      KEEP_MEAL_TYPES
    );

    const targetDayKey = utcDayKeyFromLocalDate(targetDate);
    for (const [source, draft] of [
      [breakfast, breakfastDraft],
      [dinner, dinnerDraft],
    ] as const) {
      expect(utcNormalizedDayKey(draft.date as number, draft.timezone as string)).toBe(
        targetDayKey
      );
      expect(
        wallClockDateInTimezone(draft.date as number, draft.timezone as string).getHours()
      ).toBe(wallClockDateInTimezone(source.date, source.timezone).getHours());
      expect(draft.type).toBe(source.type);
    }

    expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
  });
});

describe('NutritionService.splitNutritionLogsToDate', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("puts the split portion on the target day at the log's own time of day", async () => {
    const { created } = captureCreatedRecords();
    const targetDate = new Date(2026, 7, 1);
    const log = mockLog({ id: 'a', type: 'dinner', date: Date.UTC(2026, 6, 14, 19, 45) });
    capturePreparedUpdate(log);

    await NutritionService.splitNutritionLogsToDate([log], targetDate, 'snack', 50);

    expect(created).toHaveLength(1);
    expect(created[0].type).toBe('snack');
    expect(utcNormalizedDayKey(created[0].date as number, created[0].timezone as string)).toBe(
      utcDayKeyFromLocalDate(targetDate)
    );
    expect(
      wallClockDateInTimezone(created[0].date as number, created[0].timezone as string).getHours()
    ).toBe(wallClockDateInTimezone(log.date, log.timezone).getHours());
  });
});

describe('NutritionService health platform mirroring', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it.each([undefined, 'imported-record'])(
    'mirrors newly logged food only when it is not imported (%s)',
    async (externalId) => {
      jest.mocked(encryptNutritionLogSnapshot).mockResolvedValue({
        loggedFoodName: 'name',
        loggedCalories: 'cal',
        loggedProtein: 'pro',
        loggedCarbs: 'carb',
        loggedFat: 'fat',
        loggedFiber: 'fiber',
        loggedMicrosJson: '{}',
      });
      const prepareCreate = jest.fn((callback: (record: Record<string, unknown>) => void) => {
        const log = { id: 'new-log' };
        callback(log);
        return log;
      });
      mockDatabase.get.mockImplementation(
        (table: string) =>
          (table === 'foods'
            ? {
                query: jest.fn(() => ({
                  fetch: jest
                    .fn()
                    .mockResolvedValue([{ id: 'food', resolvedNutritionBasis: 'per_100g' }]),
                })),
              }
            : { prepareCreate }) as any
      );

      const [log] = await NutritionService.logFoods([
        {
          foodId: 'food',
          date: new Date(2026, 6, 14, 12),
          mealType: 'lunch',
          amount: 100,
          externalId,
        },
      ]);

      expect(log.externalId).toBe(externalId);
      if (externalId) {
        expect(mockExportLogs).not.toHaveBeenCalled();
      } else {
        expect(mockExportLogs).toHaveBeenCalledWith([log], expect.any(String));
      }
    }
  );

  it('does not mirror an edit whose database update failed', async () => {
    const log = mockLog();
    capturePreparedUpdate(log);
    mockDatabase.batch.mockRejectedValueOnce(new Error('write failed'));
    mockDatabase.get.mockReturnValue({ find: jest.fn().mockResolvedValue(log) } as any);

    await expect(NutritionService.updateNutritionLog(log.id, { amount: 200 })).rejects.toThrow(
      'write failed'
    );
    expect(mockExportLogs).not.toHaveBeenCalled();
  });

  it('mirrors meal scaling and grouping meal-type changes but not display-only regrouping', async () => {
    const log = mockLog({ id: 'a', type: 'breakfast' });
    capturePreparedUpdate(log);

    await scaleMealNutritionLogsToTotalGrams([{ log, gramWeight: 100 }], 200);
    expect(mockExportLogs).toHaveBeenCalledWith([log], expect.any(String));

    mockExportLogs.mockClear();
    await NutritionService.groupNutritionLogs([log], { groupId: 'group', mealType: 'dinner' });
    expect(mockExportLogs).toHaveBeenCalledWith([log], expect.any(String));

    mockExportLogs.mockClear();
    await NutritionService.groupNutritionLogs([log], { groupId: 'another-group' });
    expect(mockExportLogs).not.toHaveBeenCalled();
  });

  it('duplicates a log as a new platform record without copying its external id', async () => {
    const original = mockLog({ id: 'original', externalId: 'foreign-record' });
    const create = jest.fn(async (callback: (record: Record<string, unknown>) => void) => {
      const copy = { id: 'copy' };
      callback(copy);
      return copy;
    });
    mockDatabase.get.mockReturnValue({
      find: jest.fn().mockResolvedValue(original),
      create,
    } as any);

    const copy = await NutritionService.duplicateNutritionLog(original.id);

    expect(copy).toMatchObject({ id: 'copy', amount: original.amount, date: original.date });
    expect(copy.externalId).toBeUndefined();
    expect(mockExportLogs).toHaveBeenCalledWith([copy], expect.any(String));
  });

  it('updates tracking fields through the service before mirroring, clearing a portion explicitly', async () => {
    const log = mockLog({ id: 'a' });
    const prepareUpdate = jest.fn((callback: (record: NutritionLog) => void) => {
      callback(log);
      return log;
    });
    Object.assign(log, { portionId: 'old-portion', prepareUpdate });
    mockDatabase.get.mockReturnValue({ find: jest.fn().mockResolvedValue(log) } as any);

    await NutritionService.updateNutritionLog(log.id, {
      amount: 250,
      date: 42,
      mealType: 'dinner',
      timezone: '+02:00',
      portionId: null,
    });

    expect(log).toMatchObject({ amount: 250, date: 42, type: 'dinner', timezone: '+02:00' });
    expect(log.portionId).toBeUndefined();
    expect(mockExportLogs).toHaveBeenCalledWith([log], expect.any(String));
    expect(mockDatabase.batch).toHaveBeenCalledWith(log);
    expect(mockDatabase.batch.mock.invocationCallOrder[0]).toBeLessThan(
      mockExportLogs.mock.invocationCallOrder[0]
    );

    Object.assign(log, { portionId: 'preserved' });
    await NutritionService.updateNutritionLog(log.id, { amount: 100 });
    expect(log.portionId).toBe('preserved');
  });

  it('removes the platform copies of batch-deleted logs', async () => {
    const logs = [mockLog({ id: 'a' }), mockLog({ id: 'b' })];
    logs.forEach(capturePreparedUpdate);

    await NutritionService.deleteNutritionLogsBatch(logs);

    expect(mockRemoveLogs).toHaveBeenCalledWith(logs, expect.any(String));
  });

  it('brings undone deletes back in one batch and exports them again', async () => {
    const logs = [mockLog({ id: 'a' }), mockLog({ id: 'b' })];
    const drafts = logs.map(capturePreparedUpdate);

    await NutritionService.restoreNutritionLogsBatch(logs);

    expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
    expect(mockDatabase.batch).toHaveBeenCalledWith(...drafts);
    drafts.forEach((draft) => {
      expect(draft.deletedAt).toBeUndefined();
      expect(draft).toHaveProperty('deletedAt');
      expect(draft.updatedAt).toEqual(expect.any(Number));
    });
    expect(mockExportLogs).toHaveBeenCalledWith(logs, expect.any(String));
  });

  it('re-exports moved logs and exports the new copies of copied ones', async () => {
    const log = mockLog({ id: 'a', type: 'breakfast' });
    capturePreparedUpdate(log);

    await NutritionService.transferNutritionLogs([log], 'move', new Date(2026, 7, 1), 'lunch');
    expect(mockExportLogs).toHaveBeenCalledWith([log], expect.any(String));

    mockExportLogs.mockClear();
    const { created } = captureCreatedRecords();
    await NutritionService.transferNutritionLogs([log], 'copy', new Date(2026, 7, 1), 'lunch');
    const exported = mockExportLogs.mock.calls[0][0] as unknown[];
    expect(exported).toHaveLength(created.length);
    expect(exported).not.toContain(log);
  });

  it('exports both the reduced original and the split-off portion', async () => {
    const log = mockLog({ id: 'a', type: 'dinner' });
    capturePreparedUpdate(log);
    captureCreatedRecords();

    await NutritionService.splitNutritionLogsToDate([log], new Date(2026, 7, 1), 'snack', 50);

    const exported = mockExportLogs.mock.calls[0][0] as unknown[];
    expect(exported).toHaveLength(2);
    expect(exported).toContain(log);
  });

  it('re-exports merged logs and removes the ones it deleted', async () => {
    const kept = mockLog({ id: 'a' });
    const dropped = mockLog({ id: 'b' });
    [kept, dropped].forEach(capturePreparedUpdate);

    await NutritionService.mergeDuplicateNutritionLogs([{ log: kept, newAmount: 250 }], [dropped]);

    expect(mockExportLogs).toHaveBeenCalledWith([kept], expect.any(String));
    expect(mockRemoveLogs).toHaveBeenCalledWith([dropped], expect.any(String));
  });
});

describe('scaleMealNutritionLogsToTotalGrams', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('scales a per-serving log by the same ratio instead of zeroing it', async () => {
    const grams = mockLog({ id: 'rice', amount: 100 });
    const servings = mockLog({ id: 'bar', amount: 2 });
    (servings as unknown as { snapshotBasis: string }).snapshotBasis = 'per_serving';
    const [gramsDraft, servingsDraft] = [grams, servings].map(capturePreparedUpdate);

    await scaleMealNutritionLogsToTotalGrams(
      [
        { log: grams, gramWeight: 100 },
        { log: servings, gramWeight: 0 },
      ],
      200
    );

    expect(gramsDraft.amount).toBe(200);
    expect(servingsDraft.amount).toBe(4);
  });
});

describe('NutritionService.getFavoriteFoods', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('orders favorites deterministically by created_at desc then id asc before pagination', async () => {
    const fetch = jest.fn().mockResolvedValue([]);
    const extend = jest.fn();
    const queryObj = { extend, fetch };
    extend.mockReturnValue(queryObj);
    const query = jest.fn(() => queryObj);
    mockDatabase.get.mockReturnValue({ query } as any);

    await NutritionService.getFavoriteFoods(10, 20);

    expect(mockDatabase.get).toHaveBeenCalledWith('foods');
    expect(query).toHaveBeenCalledWith(
      { field: 'deleted_at', condition: null },
      { field: 'is_favorite', condition: true },
      { kind: 'sortBy', field: 'created_at', direction: 'desc' },
      { kind: 'sortBy', field: 'id', direction: 'asc' }
    );
    expect(extend).toHaveBeenCalledWith({ kind: 'skip', count: 20 }, { kind: 'take', count: 10 });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('applies take without skip when offset is 0', async () => {
    const fetch = jest.fn().mockResolvedValue([]);
    const extend = jest.fn();
    const queryObj = { extend, fetch };
    extend.mockReturnValue(queryObj);
    const query = jest.fn(() => queryObj);
    mockDatabase.get.mockReturnValue({ query } as any);

    await NutritionService.getFavoriteFoods(15, 0);

    expect(extend).toHaveBeenCalledWith({ kind: 'take', count: 15 });
  });
});

describe('NutritionService enteredUnit/enteredAmount sync and streak cache invalidation', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('copies enteredUnit and enteredAmount on transferNutritionLogs copy and invalidates streak', async () => {
    const { created } = captureCreatedRecords();
    const source = mockLog({ id: 'a', enteredUnit: 'cup', enteredAmount: 1.5 });

    await NutritionService.transferNutritionLogs([source], 'copy', new Date(2026, 7, 1), 'lunch');

    expect(created[0].enteredUnit).toBe('cup');
    expect(created[0].enteredAmount).toBe(1.5);
    expect(AsyncStorage.removeItem).toHaveBeenCalledWith(MACRO_STREAK_STATE);
  });

  it('copies enteredUnit and enteredAmount on duplicateNutritionLog and invalidates streak', async () => {
    const original = mockLog({ id: 'a', enteredUnit: 'tbsp', enteredAmount: 2 });
    const create = jest.fn(async (cb: (record: Record<string, unknown>) => void) => {
      const record: Record<string, unknown> = {};
      cb(record);
      return record;
    });
    mockDatabase.get.mockReturnValue({
      find: jest.fn().mockResolvedValue(original),
      create,
    } as any);

    const copy = (await NutritionService.duplicateNutritionLog('a')) as unknown as Record<
      string,
      unknown
    >;

    expect(copy.enteredUnit).toBe('tbsp');
    expect(copy.enteredAmount).toBe(2);
    expect(AsyncStorage.removeItem).toHaveBeenCalledWith(MACRO_STREAK_STATE);
  });

  it('scales enteredAmount proportionally on splitNutritionLogsToDate and clears when not scalable', async () => {
    const { created } = captureCreatedRecords();
    const scalable = mockLog({ id: 'a', amount: 250, enteredUnit: 'ml', enteredAmount: 250 });
    const unscalable = mockLog({ id: 'b', amount: 100, enteredUnit: 'ml', enteredAmount: 0 });
    const scalableDraft = capturePreparedUpdate(scalable);
    const unscalableDraft = capturePreparedUpdate(unscalable);

    await NutritionService.splitNutritionLogsToDate(
      [scalable, unscalable],
      new Date(2026, 7, 1),
      'snack',
      40
    );

    expect(created[0].enteredUnit).toBe('ml');
    expect(created[0].enteredAmount).toBeCloseTo(100);
    expect(scalableDraft.enteredUnit).toBe('ml');
    expect(scalableDraft.enteredAmount).toBeCloseTo(150);

    expect(created[1].enteredUnit).toBeUndefined();
    expect(created[1].enteredAmount).toBeUndefined();
    expect(unscalableDraft.enteredUnit).toBeUndefined();
    expect(unscalableDraft.enteredAmount).toBeUndefined();
    expect(AsyncStorage.removeItem).toHaveBeenCalledWith(MACRO_STREAK_STATE);
  });

  it('scales enteredAmount proportionally in scaleMealNutritionLogsToTotalGrams', async () => {
    const volumeLog = mockLog({ id: 'milk', amount: 250, enteredUnit: 'cup', enteredAmount: 1 });
    const brokenVolume = mockLog({ id: 'oil', amount: 15, enteredUnit: 'tbsp', enteredAmount: 0 });
    const volumeDraft = capturePreparedUpdate(volumeLog);
    const brokenDraft = capturePreparedUpdate(brokenVolume);

    await scaleMealNutritionLogsToTotalGrams(
      [
        { log: volumeLog, gramWeight: 250 },
        { log: brokenVolume, gramWeight: 15 },
      ],
      530
    );

    expect(volumeDraft.enteredUnit).toBe('cup');
    expect(volumeDraft.enteredAmount).toBeCloseTo(2);
    expect(brokenDraft.enteredUnit).toBeUndefined();
    expect(brokenDraft.enteredAmount).toBeUndefined();
    expect(AsyncStorage.removeItem).toHaveBeenCalledWith(MACRO_STREAK_STATE);
  });

  it('preserves portionId for per_serving logs and syncs enteredUnit/enteredAmount in mergeDuplicateNutritionLogs', async () => {
    const perServing = mockLog({
      id: 'bar',
      amount: 1,
      portionId: 'serving-1',
      snapshotBasis: 'per_serving',
      enteredUnit: 'cup',
      enteredAmount: 1,
    });
    const per100g = mockLog({
      id: 'oats',
      amount: 100,
      portionId: 'scoop-1',
      snapshotBasis: 'per_100g',
      enteredUnit: 'cup',
      enteredAmount: 1,
    });
    const dropped = mockLog({ id: 'dropped' });
    const [servingDraft, gramsDraft] = [perServing, per100g].map(capturePreparedUpdate);
    capturePreparedUpdate(dropped);

    await NutritionService.mergeDuplicateNutritionLogs(
      [
        { log: perServing, newAmount: 3 },
        { log: per100g, newAmount: 200, enteredUnit: 'cup', enteredAmount: 2 },
      ],
      [dropped]
    );

    expect(servingDraft.amount).toBe(3);
    expect('portionId' in servingDraft).toBe(false);
    expect(servingDraft.enteredUnit).toBeUndefined();
    expect(servingDraft.enteredAmount).toBeUndefined();

    expect(gramsDraft.amount).toBe(200);
    expect(gramsDraft.portionId).toBeUndefined();
    expect(gramsDraft.enteredUnit).toBe('cup');
    expect(gramsDraft.enteredAmount).toBe(2);
    expect(AsyncStorage.removeItem).toHaveBeenCalledWith(MACRO_STREAK_STATE);
  });

  it('invalidates MACRO_STREAK_STATE on deleteNutritionLog and deleteNutritionLogsBatch', async () => {
    const log = {
      id: 'del-1',
      markAsDeleted: jest.fn(async () => undefined),
    } as unknown as NutritionLog;
    mockDatabase.get.mockReturnValue({ find: jest.fn().mockResolvedValue(log) } as any);

    await NutritionService.deleteNutritionLog('del-1');
    expect(AsyncStorage.removeItem).toHaveBeenCalledWith(MACRO_STREAK_STATE);

    jest.clearAllMocks();
    const batchLog = mockLog({ id: 'del-2' });
    capturePreparedUpdate(batchLog);
    await NutritionService.deleteNutritionLogsBatch([batchLog]);
    expect(AsyncStorage.removeItem).toHaveBeenCalledWith(MACRO_STREAK_STATE);
  });
});

describe('Meal Prep diary linkage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(validateMealPrepDiaryRestore).mockResolvedValue(undefined);
  });

  function linkedLogs() {
    const groupId = mealPrepGroupId('portion-test');
    return [mockLog({ id: 'prep-a', groupId }), mockLog({ id: 'prep-b', groupId })];
  }

  it('creates a new ordinary group for a copy without changing the source batch link', async () => {
    const logs = linkedLogs();
    const { created } = captureCreatedRecords();
    await NutritionService.transferNutritionLogs(logs, 'copy', new Date(2026, 11, 25), 'lunch');
    expect(created).toHaveLength(2);
    expect(created[0].groupId).toBe(created[1].groupId);
    expect(typeof created[0].groupId).toBe('string');
    expect(isMealPrepGroupId(created[0].groupId as string)).toBe(false);
    expect(logs.every((log) => isMealPrepGroupId(log.groupId))).toBe(true);
  });

  it('rejects a partial delete or move but permits deleting the whole group', async () => {
    const logs = linkedLogs();
    logs.forEach(capturePreparedUpdate);
    const query = jest.fn(() => ({ fetch: jest.fn().mockResolvedValue(logs) }));
    mockDatabase.get.mockReturnValue({ query } as any);
    await expect(NutritionService.deleteNutritionLogsBatch([logs[0]])).rejects.toThrow(
      'whole batch-linked'
    );
    await expect(
      NutritionService.transferNutritionLogs([logs[0]], 'move', new Date(2026, 11, 25), 'lunch')
    ).rejects.toThrow('whole batch-linked');
    expect(mockDatabase.batch).not.toHaveBeenCalled();
    await NutritionService.deleteNutritionLogsBatch(logs);
    expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
    expect(mockRemoveLogs).toHaveBeenCalledWith(logs, expect.any(String));
  });

  it('rejects linked restore when the ledger would overdraw the batch', async () => {
    const logs = linkedLogs();
    jest
      .mocked(validateMealPrepDiaryRestore)
      .mockRejectedValueOnce(new Error('Batch stock already used'));
    await expect(NutritionService.restoreNutritionLogsBatch(logs)).rejects.toThrow(
      'Batch stock already used'
    );
    expect(validateMealPrepDiaryRestore).toHaveBeenCalledWith(logs);
    expect(mockDatabase.batch).not.toHaveBeenCalled();
  });

  it('rejects generic split, scaling and ungrouping without touching inventory-linked rows', async () => {
    const logs = linkedLogs();
    await expect(
      NutritionService.splitNutritionLogsToDate(logs, new Date(2026, 11, 25), 'lunch', 50)
    ).rejects.toThrow('Meal Prep');
    await expect(
      scaleMealNutritionLogsToTotalGrams(
        logs.map((log) => ({ log, gramWeight: 100 })),
        300
      )
    ).rejects.toThrow('Meal Prep');
    await expect(NutritionService.ungroupNutritionLogs(logs)).rejects.toThrow('Meal Prep');
    expect(mockDatabase.batch).not.toHaveBeenCalled();
  });
});

describe('NutritionService.logTrackedEntries volume persistence', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(encryptNutritionLogSnapshot).mockResolvedValue({
      loggedFoodName: 'name',
      loggedCalories: 'cal',
      loggedProtein: 'pro',
      loggedCarbs: 'carb',
      loggedFat: 'fat',
      loggedFiber: 'fiber',
      loggedMicrosJson: '{}',
    });
  });

  it('persists volume on estimated and existing foods, updates existing food density, and forwards volume to photographed meals', async () => {
    const existingFood = {
      id: 'food-milk',
      name: 'Milk',
      resolvedNutritionBasis: 'per_100g',
      calories: 60,
      protein: 3,
      carbs: 5,
      fat: 3,
      fiber: 0,
      gramsPerMl: undefined,
      deletedAt: undefined,
      prepareUpdate: jest.fn((cb: (record: Record<string, unknown>) => void) => {
        const draft: Record<string, unknown> = { id: 'food-milk' };
        cb(draft);
        return draft;
      }),
    };

    const createdFoods: Record<string, unknown>[] = [];
    const createdLogs: Record<string, unknown>[] = [];
    const makeCollection = (table: string) => ({
      query: jest.fn(() => ({
        fetch: jest.fn().mockResolvedValue(table === 'foods' ? [existingFood] : []),
      })),
      prepareCreate: jest.fn((cb: (record: Record<string, unknown>) => void) => {
        const record: Record<string, unknown> = {
          id:
            table === 'foods'
              ? `est-food-${createdFoods.length + 1}`
              : `log-${createdLogs.length + 1}`,
        };
        cb(record);
        if (table === 'foods') {
          createdFoods.push(record);
        } else {
          createdLogs.push(record);
        }

        return record;
      }),
    });

    mockDatabase.get.mockImplementation(((table: string) => makeCollection(table)) as any);
    const { MealService } = require('@/database/services/MealService');

    const logs = await NutritionService.logTrackedEntries(new Date(2026, 6, 14), [
      {
        groups: [
          {
            kind: 'foods',
            groupId: 'grp-1',
            loggedMealName: 'Smoothie',
            imageUrl: 'file:///smoothie.jpg',
            foods: [
              {
                name: 'Milk',
                foodId: 'food-milk',
                grams: 257.5,
                calories: 155,
                protein: 8,
                carbs: 12,
                fat: 8,
                volume: { enteredUnit: 'cup', enteredAmount: 1, gramsPerMl: 1.03 },
              },
              {
                name: 'Honey',
                grams: 21,
                calories: 64,
                protein: 0,
                carbs: 17,
                fat: 0,
                volume: { enteredUnit: 'tbsp', enteredAmount: 1, gramsPerMl: 1.42 },
              },
            ],
          },
        ],
        mealType: 'breakfast',
      },
    ]);

    expect(logs).toHaveLength(2);
    expect(createdLogs[0]).toMatchObject({
      foodId: 'food-milk',
      amount: 257.5,
      enteredUnit: 'cup',
      enteredAmount: 1,
    });
    expect(createdFoods[0]).toMatchObject({
      name: 'Honey',
      gramsPerMl: 1.42,
    });
    expect(createdLogs[1]).toMatchObject({
      amount: 21,
      enteredUnit: 'tbsp',
      enteredAmount: 1,
    });
    expect(existingFood.prepareUpdate).toHaveBeenCalledTimes(1);
    const batchArgs = (mockDatabase.batch as jest.Mock).mock.calls[0];
    expect(batchArgs).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: 'food-milk', gramsPerMl: 1.03 })])
    );

    expect(MealService.createMealFromFoods).toHaveBeenCalledWith(
      'Smoothie',
      [
        {
          foodId: 'food-milk',
          amount: 257.5,
          volume: { enteredUnit: 'cup', enteredAmount: 1, gramsPerMl: 1.03 },
        },
        {
          foodId: 'est-food-1',
          amount: 21,
          volume: { enteredUnit: 'tbsp', enteredAmount: 1, gramsPerMl: 1.42 },
        },
      ],
      undefined,
      true,
      undefined,
      { imageUrl: 'file:///smoothie.jpg' }
    );
  });

  it('writes brand, imageUrl and isFavorite from planFoodLogEdits onto the edited food in updateNutritionLog', async () => {
    const foodLogEdits = require('@/utils/foodLogEdits');
    const spy = jest.spyOn(foodLogEdits, 'planFoodLogEdits').mockReturnValueOnce({
      food: { brand: 'Dairy Co', imageUrl: 'file:///milk.jpg', isFavorite: true },
      snapshot: {},
    });
    const log = mockLog({ id: 'log-edit' });
    capturePreparedUpdate(log);
    (log as unknown as { getDecryptedSnapshot: jest.Mock }).getDecryptedSnapshot = jest
      .fn()
      .mockResolvedValue({
        loggedFoodName: 'Milk',
        loggedCalories: 60,
        loggedProtein: 3,
        loggedCarbs: 5,
        loggedFat: 3,
        loggedFiber: 0,
      });
    const food = {
      id: 'food-log-edit',
      deletedAt: undefined,
      prepareUpdate: jest.fn((cb: (record: Record<string, unknown>) => void) => {
        const draft: Record<string, unknown> = { id: 'food-log-edit' };
        cb(draft);
        return draft;
      }),
    };
    mockDatabase.get.mockImplementation(((table: string) => ({
      find: jest.fn().mockResolvedValue(table === 'foods' ? food : log),
    })) as any);

    try {
      await NutritionService.updateNutritionLog(log.id, {
        foodEdits: { name: 'Milk' },
      });
    } finally {
      spy.mockRestore();
    }

    expect(food.prepareUpdate).toHaveBeenCalledTimes(1);
    expect(mockDatabase.batch).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        id: 'food-log-edit',
        brand: 'Dairy Co',
        imageUrl: 'file:///milk.jpg',
        isFavorite: true,
      })
    );
  });

  it('deletes a replaced local food image after database.write commits in updateNutritionLog', async () => {
    const foodLogEdits = require('@/utils/foodLogEdits');
    const spy = jest.spyOn(foodLogEdits, 'planFoodLogEdits').mockReturnValueOnce({
      food: { imageUrl: 'file:///foods/new.jpg' },
      snapshot: {},
    });
    const log = mockLog({ id: 'log-img-replace' });
    capturePreparedUpdate(log);
    (log as unknown as { getDecryptedSnapshot: jest.Mock }).getDecryptedSnapshot = jest
      .fn()
      .mockResolvedValue({
        loggedFoodName: 'Milk',
        loggedCalories: 60,
        loggedProtein: 3,
        loggedCarbs: 5,
        loggedFat: 3,
        loggedFiber: 0,
      });
    const food = {
      id: 'food-img-replace',
      imageUrl: 'file:///foods/old.jpg',
      deletedAt: undefined,
      prepareUpdate: jest.fn((cb: (record: Record<string, unknown>) => void) => {
        const draft: Record<string, unknown> = { id: 'food-img-replace' };
        cb(draft);
        return draft;
      }),
    };
    mockDatabase.get.mockImplementation(((table: string) => ({
      find: jest.fn().mockResolvedValue(table === 'foods' ? food : log),
    })) as any);

    try {
      await NutritionService.updateNutritionLog(log.id, {
        foodEdits: { imageUrl: 'file:///foods/new.jpg' },
      });
    } finally {
      spy.mockRestore();
    }

    expect(deleteFoodImage).toHaveBeenCalledTimes(1);
    expect(deleteFoodImage).toHaveBeenCalledWith('file:///foods/old.jpg');
  });

  it('does not delete image in updateNutritionLog when image is remote or food is missing/deleted', async () => {
    const foodLogEdits = require('@/utils/foodLogEdits');
    const spy = jest.spyOn(foodLogEdits, 'planFoodLogEdits').mockReturnValueOnce({
      food: { imageUrl: 'file:///foods/new.jpg' },
      snapshot: {},
    });
    const log = mockLog({ id: 'log-img-remote' });
    capturePreparedUpdate(log);
    (log as unknown as { getDecryptedSnapshot: jest.Mock }).getDecryptedSnapshot = jest
      .fn()
      .mockResolvedValue({
        loggedFoodName: 'Milk',
        loggedCalories: 60,
        loggedProtein: 3,
        loggedCarbs: 5,
        loggedFat: 3,
        loggedFiber: 0,
      });
    const food = {
      id: 'food-img-remote',
      imageUrl: 'https://cdn.example.com/old.jpg',
      deletedAt: undefined,
      prepareUpdate: jest.fn((cb: (record: Record<string, unknown>) => void) => {
        const draft: Record<string, unknown> = { id: 'food-img-remote' };
        cb(draft);
        return draft;
      }),
    };
    mockDatabase.get.mockImplementation(((table: string) => ({
      find: jest.fn().mockResolvedValue(table === 'foods' ? food : log),
    })) as any);

    try {
      await NutritionService.updateNutritionLog(log.id, {
        foodEdits: { imageUrl: 'file:///foods/new.jpg' },
      });
    } finally {
      spy.mockRestore();
    }

    expect(deleteFoodImage).not.toHaveBeenCalled();
  });

  it('updates food.isFavorite inside updateNutritionLog when isFavorite is provided without foodEdits', async () => {
    const log = mockLog({ id: 'log-fav-toggle' });
    capturePreparedUpdate(log);
    const food = {
      id: 'food-fav-toggle',
      isFavorite: false,
      deletedAt: undefined,
      prepareUpdate: jest.fn((cb: (record: Record<string, unknown>) => void) => {
        const draft: Record<string, unknown> = { id: 'food-fav-toggle' };
        cb(draft);
        return draft;
      }),
    };
    mockDatabase.get.mockImplementation(((table: string) => ({
      find: jest.fn().mockResolvedValue(table === 'foods' ? food : log),
    })) as any);

    await NutritionService.updateNutritionLog(log.id, {
      isFavorite: true,
    });

    expect(food.prepareUpdate).toHaveBeenCalledTimes(1);
    expect(mockDatabase.batch).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        id: 'food-fav-toggle',
        isFavorite: true,
      })
    );
  });

  it('creates photographed meals in parallel via Promise.allSettled and isolates individual failures', async () => {
    const createdFoods: Record<string, unknown>[] = [];
    const createdLogs: Record<string, unknown>[] = [];
    const makeCollection = (table: string) => ({
      query: jest.fn(() => ({ fetch: jest.fn().mockResolvedValue([]) })),
      prepareCreate: jest.fn((cb: (record: Record<string, unknown>) => void) => {
        const record: Record<string, unknown> = {
          id:
            table === 'foods'
              ? `est-food-${createdFoods.length + 1}`
              : `log-${createdLogs.length + 1}`,
        };
        cb(record);
        if (table === 'foods') {
          createdFoods.push(record);
        } else {
          createdLogs.push(record);
        }

        return record;
      }),
    });
    mockDatabase.get.mockImplementation(((table: string) => makeCollection(table)) as any);

    const { MealService } = require('@/database/services/MealService');
    const { handleError } = require('@/utils/handleError');
    let rejectFirst!: (reason: Error) => void;
    let resolveSecond!: (value: unknown) => void;
    const firstPromise = new Promise((_, reject) => {
      rejectFirst = reject;
    });
    const secondPromise = new Promise((resolve) => {
      resolveSecond = resolve;
    });
    (MealService.createMealFromFoods as jest.Mock)
      .mockReturnValueOnce(firstPromise)
      .mockReturnValueOnce(secondPromise);

    const run = NutritionService.logTrackedEntries(new Date(2026, 6, 14), [
      {
        groups: [
          {
            kind: 'foods',
            loggedMealName: 'Meal 1',
            imageUrl: 'file:///m1.jpg',
            foods: [
              { name: 'A', grams: 100, calories: 100, protein: 10, carbs: 10, fat: 2 },
              { name: 'B', grams: 100, calories: 100, protein: 10, carbs: 10, fat: 2 },
            ],
          },
          {
            kind: 'foods',
            loggedMealName: 'Meal 2',
            imageUrl: 'file:///m2.jpg',
            foods: [
              { name: 'C', grams: 100, calories: 100, protein: 10, carbs: 10, fat: 2 },
              { name: 'D', grams: 100, calories: 100, protein: 10, carbs: 10, fat: 2 },
            ],
          },
        ],
        mealType: 'lunch',
      },
    ]);

    // Both photographed meal creations must start before either settles.
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(MealService.createMealFromFoods).toHaveBeenCalledTimes(2);

    const err = new Error('meal 1 failed');
    rejectFirst(err);
    resolveSecond({});
    const logs = await run;

    expect(logs).toHaveLength(4);
    expect(handleError).toHaveBeenCalledWith(err, 'NutritionService.logTrackedEntries.createMeal');
  });
});

describe('NutritionService.logTrackedEntries', () => {
  const food = (name: string) => ({
    name,
    grams: 100,
    calories: 100,
    protein: 10,
    carbs: 10,
    fat: 2,
  });
  const entries = [
    {
      groups: [
        {
          kind: 'foods' as const,
          groupId: 'grp-breakfast',
          loggedMealName: 'Oats',
          foods: [food('A'), food('B')],
        },
      ],
      mealType: 'breakfast' as const,
      consumedTime: new Date(2026, 6, 14, 8, 15),
    },
    {
      groups: [
        {
          kind: 'foods' as const,
          groupId: 'grp-dinner',
          loggedMealName: 'Stew',
          foods: [food('C'), food('D')],
        },
      ],
      mealType: 'dinner' as const,
      consumedTime: new Date(2026, 6, 14, 20, 45),
    },
  ];

  beforeEach(() => {
    jest.clearAllMocks();
    let created = 0;
    mockDatabase.get.mockImplementation((() => ({
      query: jest.fn(() => ({ fetch: jest.fn().mockResolvedValue([]) })),
      prepareCreate: jest.fn((cb: (record: Record<string, unknown>) => void) => {
        const record: Record<string, unknown> = { id: `record-${++created}` };
        cb(record);
        return record;
      }),
    })) as any);
  });

  it('writes every meal in one batch, each with its own type, time and group, and publishes once', async () => {
    const logs = await NutritionService.logTrackedEntries(new Date(2026, 6, 14), entries);

    expect(mockDatabase.write).toHaveBeenCalledTimes(1);
    expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
    expect((mockDatabase.batch as jest.Mock).mock.calls[0]).toHaveLength(8);
    expect(logs.map((log) => [log.type, log.date, log.groupId])).toEqual([
      ['breakfast', new Date(2026, 6, 14, 8, 15).getTime(), 'grp-breakfast'],
      ['breakfast', new Date(2026, 6, 14, 8, 15).getTime(), 'grp-breakfast'],
      ['dinner', new Date(2026, 6, 14, 20, 45).getTime(), 'grp-dinner'],
      ['dinner', new Date(2026, 6, 14, 20, 45).getTime(), 'grp-dinner'],
    ]);
    expect(widgetEvents.emitNutritionWidgetUpdate).toHaveBeenCalledTimes(1);
    expect(mockExportLogs.mock.calls.length + mockExportLog.mock.calls.length).toBe(1);
  });

  it('writes and publishes nothing when the batch fails', async () => {
    (mockDatabase.batch as jest.Mock).mockRejectedValueOnce(new Error('disk full'));

    await expect(
      NutritionService.logTrackedEntries(new Date(2026, 6, 14), entries)
    ).rejects.toThrow('disk full');
    expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
    expect(widgetEvents.emitNutritionWidgetUpdate).not.toHaveBeenCalled();
    expect(mockExportLogs).not.toHaveBeenCalled();
  });

  it('does not write when there are no entries', async () => {
    await expect(NutritionService.logTrackedEntries(new Date(2026, 6, 14), [])).resolves.toEqual(
      []
    );
    expect(mockDatabase.write).not.toHaveBeenCalled();
  });
});
