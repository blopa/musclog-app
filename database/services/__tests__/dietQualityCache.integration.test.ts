import AsyncStorage from '@react-native-async-storage/async-storage';

import { ASYNC_STORAGE_EXCLUDED_KEYS } from '@/constants/exportImport';
import { DIET_QUALITY_CACHE } from '@/constants/misc';
import { database } from '@/database/database-instance';
import { encryptNutritionLogSnapshot, encryptUserMetricFields } from '@/database/encryptionHelpers';
import type Food from '@/database/models/Food';
import NutritionLog from '@/database/models/NutritionLog';
import type UserMetric from '@/database/models/UserMetric';
import { DietQualityService } from '@/database/services/DietQualityService';
import { localCalendarDayPlusDays } from '@/utils/calendarDate';
import { getTimezoneAt } from '@/utils/timezone';

jest.mock('@/database/adapter', () => {
  const Loki = jest.requireActual('@nozbe/watermelondb/adapters/lokijs').default;

  return {
    __esModule: true,
    default: new Loki({
      schema: jest.requireActual('@/database/schema').schema,
      migrations: jest.requireActual('@/database/migrations').migrations,
      useWebWorker: false,
      useIncrementalIndexedDB: false,
      extraLokiOptions: { autosave: false },
      _testLokiAdapter: new (require('lokijs').LokiMemoryAdapter)(),
    }),
  };
});

const NOW = new Date(2026, 9, 20, 12, 0, 0);
const CREATED = NOW.getTime() - 30 * 24 * 60 * 60 * 1000;

function onOffsetDay(offset: number): number {
  const day = localCalendarDayPlusDays(NOW, offset);

  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), 13).getTime();
}

async function seedFood(): Promise<void> {
  await database.write(async () => {
    await database.get<Food>('foods').create((record) => {
      Object.assign(record._raw, {
        id: 'food-oats',
        name: 'Rolled Oats',
        nutrition_basis: 'per_100g',
        micros_json: '',
        created_at: CREATED,
        updated_at: CREATED,
      });
    });
  });
}

async function seedLog(offset: number, amount = 100): Promise<NutritionLog> {
  const snapshot = await encryptNutritionLogSnapshot({
    loggedFoodName: 'Rolled Oats',
    loggedCalories: 1200,
    loggedProtein: 60,
    loggedCarbs: 150,
    loggedFat: 40,
    loggedFiber: 20,
    loggedMicros: { sodium: 0.4, sugar: 10, saturatedFat: 8, potassium: 2 },
  });

  return database.write(async () =>
    database.get<NutritionLog>('nutrition_logs').create((record) => {
      Object.assign(record._raw, {
        food_id: 'food-oats',
        type: 'lunch',
        amount,
        logged_food_name: snapshot.loggedFoodName,
        logged_calories: snapshot.loggedCalories,
        logged_protein: snapshot.loggedProtein,
        logged_carbs: snapshot.loggedCarbs,
        logged_fat: snapshot.loggedFat,
        logged_fiber: snapshot.loggedFiber,
        logged_micros_json: snapshot.loggedMicrosJson,
        snapshot_basis: 'per_100g',
        date: onOffsetDay(offset),
        timezone: getTimezoneAt(new Date(onOffsetDay(offset))),
        created_at: CREATED,
        updated_at: CREATED,
      });
    })
  );
}

async function seedWeight(value: number): Promise<void> {
  const encrypted = await encryptUserMetricFields({ value, unit: 'kg', date: CREATED });

  await database.write(async () => {
    await database.get<UserMetric>('user_metrics').create((record) => {
      Object.assign(record._raw, {
        type: 'weight',
        value: encrypted.value,
        unit: encrypted.unit,
        date: onOffsetDay(-1),
        timezone: getTimezoneAt(NOW),
        created_at: CREATED,
        updated_at: CREATED,
      });
    });
  });
}

const watchDecrypts = () => jest.spyOn(NutritionLog.prototype, 'getNutrientsAndMicros');

let logs: NutritionLog[];

beforeEach(async () => {
  jest.restoreAllMocks();
  await AsyncStorage.removeItem(DIET_QUALITY_CACHE);
  await database.write(async () => {
    await database.unsafeResetDatabase();
  });
  await seedFood();
  logs = [];

  for (const offset of [-1, -2, -3, -4]) {
    logs.push(await seedLog(offset));
  }
});

describe('DietQualityService.loadComparison', () => {
  it('scores once and answers the next load from the cache without decrypting a log', async () => {
    const decrypts = watchDecrypts();
    const first = await DietQualityService.loadComparison(NOW);

    expect(first.current.status).toBe('scored');
    expect(decrypts).toHaveBeenCalledTimes(4);

    decrypts.mockClear();

    expect(await DietQualityService.loadComparison(NOW)).toEqual(first);
    expect(decrypts).not.toHaveBeenCalled();
  });

  it('keeps the cache when food is logged today, which the window does not cover', async () => {
    await DietQualityService.loadComparison(NOW);
    await seedLog(0);
    const decrypts = watchDecrypts();

    await DietQualityService.loadComparison(NOW);

    expect(decrypts).not.toHaveBeenCalled();
  });

  it.each([
    [
      'a past entry is edited',
      async () => {
        await database.write(async () => {
          await logs[0].update((log) => {
            log.amount = 300;
          });
        });
      },
    ],
    [
      'a past entry is deleted',
      async () => {
        await logs[0].markAsDeleted();
      },
    ],
    [
      'a past day gains an entry',
      async () => {
        await seedLog(-5);
      },
    ],
    [
      'a food is renamed without a new timestamp',
      async () => {
        const food = await database.get<Food>('foods').find('food-oats');
        await database.write(async () => {
          await food.update((record) => {
            record._raw.updated_at = CREATED;
            record.name = 'Havermout';
          });
        });
      },
    ],
    [
      'a weigh-in is added',
      async () => {
        await seedWeight(82);
      },
    ],
  ])('scores again after %s', async (_label, change) => {
    await DietQualityService.loadComparison(NOW);
    await change();
    const decrypts = watchDecrypts();

    await DietQualityService.loadComparison(NOW);

    expect(decrypts).toHaveBeenCalled();
  });

  it('scores again on the next day', async () => {
    await DietQualityService.loadComparison(NOW);
    const decrypts = watchDecrypts();

    await DietQualityService.loadComparison(localCalendarDayPlusDays(NOW, 1));

    expect(decrypts).toHaveBeenCalled();
  });

  it('decrypts once when two callers ask at the same time', async () => {
    const decrypts = watchDecrypts();

    const [first, second] = await Promise.all([
      DietQualityService.loadComparison(NOW),
      DietQualityService.loadComparison(NOW),
    ]);

    expect(second).toEqual(first);
    expect(decrypts).toHaveBeenCalledTimes(4);
  });

  it('scores again when the stored entry cannot be read', async () => {
    await DietQualityService.loadComparison(NOW);
    const stored = JSON.parse((await AsyncStorage.getItem(DIET_QUALITY_CACHE)) ?? '{}');
    await AsyncStorage.setItem(
      DIET_QUALITY_CACHE,
      JSON.stringify({ ...stored, payload: 'not-a-cipher' })
    );
    const decrypts = watchDecrypts();

    const result = await DietQualityService.loadComparison(NOW);

    expect(result.current.status).toBe('scored');
    expect(decrypts).toHaveBeenCalledTimes(4);
  });

  it('keeps the cache encrypted and out of backups', async () => {
    await DietQualityService.loadComparison(NOW);
    const stored = (await AsyncStorage.getItem(DIET_QUALITY_CACHE)) ?? '';

    expect(stored).toContain('payload');
    expect(stored).not.toContain('topOpportunity');
    expect(stored).not.toContain('Rolled Oats');
    expect(ASYNC_STORAGE_EXCLUDED_KEYS.has(DIET_QUALITY_CACHE)).toBe(true);
  });
});
