import { database } from '@/database/database-instance';
import * as encryptionHelpers from '@/database/encryptionHelpers';
import {
  encryptNutritionLogSnapshot,
  encryptUserMetricFields,
  type NutritionLogSnapshotPlain,
} from '@/database/encryptionHelpers';
import type Food from '@/database/models/Food';
import type { FoodNutritionBasis, MicrosData } from '@/database/models/Food';
import type FoodPortion from '@/database/models/FoodPortion';
import type NutritionGoal from '@/database/models/NutritionGoal';
import type NutritionLog from '@/database/models/NutritionLog';
import type User from '@/database/models/User';
import type UserMetric from '@/database/models/UserMetric';
import * as queryByIds from '@/database/queryByIds';
import {
  buildDietQualityWindows,
  DietQualityRepository,
} from '@/database/repositories/DietQualityRepository';
import { localCalendarDayPlusDays, utcDayKeyFromLocalDate } from '@/utils/calendarDate';
import { clearCurrentUserSyncId } from '@/utils/currentUserStorage';
import { proteinReferenceWeightKg } from '@/utils/nutritionCalculator';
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
const NOW_MS = NOW.getTime();

function localTimeOnOffsetDay(offsetDays: number, hour = 13): number {
  const day = localCalendarDayPlusDays(NOW, offsetDays);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, 0, 0).getTime();
}

async function seedFood(options: {
  id: string;
  name: string;
  source?: string | null;
  isAiGenerated?: boolean;
  nutritionBasis?: FoodNutritionBasis;
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  fiber?: number;
  micros?: MicrosData;
  deletedAt?: number | null;
}): Promise<string> {
  await database.write(async () => {
    await database.get<Food>('foods').create((record) => {
      Object.assign(record._raw, {
        id: options.id,
        name: options.name,
        source: options.source ?? null,
        is_ai_generated: options.isAiGenerated ?? false,
        is_favorite: false,
        nutrition_basis: options.nutritionBasis ?? 'per_100g',
        calories: options.calories ?? 0,
        protein: options.protein ?? 0,
        carbs: options.carbs ?? 0,
        fat: options.fat ?? 0,
        fiber: options.fiber ?? 0,
        micros_json: options.micros ? JSON.stringify(options.micros) : '',
        created_at: NOW_MS,
        updated_at: NOW_MS,
        deleted_at: options.deletedAt ?? null,
      });
    });
  });

  return options.id;
}

async function seedPortion(id: string, name: string, gramWeight: number): Promise<string> {
  await database.write(async () => {
    await database.get<FoodPortion>('food_portions').create((record) => {
      Object.assign(record._raw, {
        id,
        name,
        gram_weight: gramWeight,
        created_at: NOW_MS,
        updated_at: NOW_MS,
      });
    });
  });

  return id;
}

async function seedEncryptedNutritionLog(options: {
  id?: string;
  foodId: string;
  date: number;
  amount: number;
  portionId?: string;
  snapshotBasis?: FoodNutritionBasis;
  snapshot?: NutritionLogSnapshotPlain | null;
  deletedAt?: number | null;
}): Promise<{ id: string; rawNameCipher: string; rawCaloriesCipher: string }> {
  const encrypted =
    options.snapshot !== null && options.snapshot !== undefined
      ? await encryptNutritionLogSnapshot(options.snapshot)
      : {
          loggedFoodName: '',
          loggedCalories: '',
          loggedProtein: '',
          loggedCarbs: '',
          loggedFat: '',
          loggedFiber: '',
          loggedMicrosJson: '',
        };

  let createdId = options.id ?? '';
  await database.write(async () => {
    const log = await database.get<NutritionLog>('nutrition_logs').create((record) => {
      Object.assign(record._raw, {
        ...(options.id ? { id: options.id } : {}),
        food_id: options.foodId,
        type: 'lunch',
        amount: options.amount,
        portion_id: options.portionId ?? null,
        logged_food_name: encrypted.loggedFoodName,
        logged_calories: encrypted.loggedCalories,
        logged_protein: encrypted.loggedProtein,
        logged_carbs: encrypted.loggedCarbs,
        logged_fat: encrypted.loggedFat,
        logged_fiber: encrypted.loggedFiber,
        logged_micros_json: encrypted.loggedMicrosJson,
        snapshot_basis: options.snapshotBasis ?? 'per_100g',
        date: options.date,
        timezone: getTimezoneAt(new Date(options.date)),
        created_at: options.date,
        updated_at: options.date,
        deleted_at: options.deletedAt ?? null,
      });
    });
    createdId = log.id;
  });

  return {
    id: createdId,
    rawNameCipher: encrypted.loggedFoodName,
    rawCaloriesCipher: encrypted.loggedCalories,
  };
}

async function seedUser(
  options: {
    gender?: 'male' | 'female' | 'other';
    dateOfBirth?: number | null;
    syncId?: string;
  } = {}
): Promise<void> {
  await database.write(async () => {
    await database.get<User>('users').create((record) => {
      Object.assign(record._raw, {
        full_name: 'Test User',
        date_of_birth: options.dateOfBirth ?? null,
        gender: options.gender ?? 'female',
        fitness_goal: 'general',
        weight_goal: 'maintain',
        activity_level: 3,
        lifting_experience: 'intermediate',
        sync_id: options.syncId ?? 'user-sync-1',
        created_at: NOW_MS,
        updated_at: NOW_MS,
      });
    });
  });
}

async function seedEncryptedMetric(options: {
  type: 'weight' | 'height';
  value: number;
  unit: string;
  date: number;
  deletedAt?: number | null;
}): Promise<void> {
  const encrypted = await encryptUserMetricFields({
    value: options.value,
    unit: options.unit,
    date: options.date,
  });

  await database.write(async () => {
    await database.get<UserMetric>('user_metrics').create((record) => {
      Object.assign(record._raw, {
        type: options.type,
        value: encrypted.value,
        unit: encrypted.unit,
        date: options.date,
        timezone: getTimezoneAt(new Date(options.date)),
        created_at: options.date,
        updated_at: options.date,
        deleted_at: options.deletedAt ?? null,
      });
    });
  });
}

async function seedNutritionGoal(options: {
  targetWeight: number;
  effectiveUntil?: number | null;
  createdAt?: number;
  deletedAt?: number | null;
}): Promise<void> {
  const createdAt = options.createdAt ?? NOW_MS;
  await database.write(async () => {
    await database.get<NutritionGoal>('nutrition_goals').create((record) => {
      Object.assign(record._raw, {
        total_calories: 2200,
        protein: 150,
        carbs: 220,
        fats: 70,
        fiber: 30,
        eating_phase: 'maintain',
        target_weight: options.targetWeight,
        effective_until: options.effectiveUntil ?? null,
        created_at: createdAt,
        updated_at: createdAt,
        deleted_at: options.deletedAt ?? null,
      });
    });
  });
}

beforeEach(async () => {
  jest.restoreAllMocks();
  await clearCurrentUserSyncId();
  await database.write(async () => {
    await database.unsafeResetDatabase();
  });
});

describe('buildDietQualityWindows', () => {
  it('builds 7-day ascending current and previous windows ending yesterday', () => {
    const windows = buildDietQualityWindows(NOW);

    expect(windows.currentWindowDayKeys).toHaveLength(7);
    expect(windows.previousWindowDayKeys).toHaveLength(7);
    expect(windows.previousWindowDayKeys[0]).toBe(
      utcDayKeyFromLocalDate(localCalendarDayPlusDays(NOW, -14))
    );
    expect(windows.previousWindowDayKeys[6]).toBe(
      utcDayKeyFromLocalDate(localCalendarDayPlusDays(NOW, -8))
    );
    expect(windows.currentWindowDayKeys[0]).toBe(
      utcDayKeyFromLocalDate(localCalendarDayPlusDays(NOW, -7))
    );
    expect(windows.currentWindowDayKeys[6]).toBe(
      utcDayKeyFromLocalDate(localCalendarDayPlusDays(NOW, -1))
    );

    for (let i = 1; i < 7; i++) {
      expect(windows.currentWindowDayKeys[i]).toBeGreaterThan(windows.currentWindowDayKeys[i - 1]);
      expect(windows.previousWindowDayKeys[i]).toBeGreaterThan(
        windows.previousWindowDayKeys[i - 1]
      );
    }
  });
});

describe('DietQualityRepository.fetchWindowData', () => {
  it('fetches encrypted logs across 14 completed days, excludes today and deleted rows, and scales per-100g and per-serving snapshots', async () => {
    await seedFood({
      id: 'food-oats',
      name: 'Rolled Oats',
      source: 'usda',
      nutritionBasis: 'per_100g',
    });
    await seedFood({
      id: 'food-bar',
      name: 'Protein Bar',
      source: 'openfoodfacts',
      nutritionBasis: 'per_serving',
    });
    const scoopPortion = await seedPortion('portion-scoop', 'Scoop', 50);

    // Previous window (offset -12): 150g of oats (1.5x per 100g)
    const { rawCaloriesCipher } = await seedEncryptedNutritionLog({
      foodId: 'food-oats',
      date: localTimeOnOffsetDay(-12, 9),
      amount: 150,
      snapshotBasis: 'per_100g',
      snapshot: {
        loggedFoodName: 'Rolled Oats',
        loggedCalories: 380,
        loggedProtein: 13,
        loggedCarbs: 66,
        loggedFat: 7,
        loggedFiber: 10,
        loggedMicros: { sodium: 0.01, potassium: 0.4, saturatedFat: 1.2, sugar: 1 },
      },
    });
    expect(rawCaloriesCipher).toMatch(/^U2FsdGVkX1/);

    // Current window (offset -5): 3 scoops * 50g = 150g (1.5x) via portion_id
    await seedEncryptedNutritionLog({
      foodId: 'food-oats',
      date: localTimeOnOffsetDay(-5, 8),
      amount: 3,
      portionId: scoopPortion,
      snapshotBasis: 'per_100g',
      snapshot: {
        loggedFoodName: 'Rolled Oats',
        loggedCalories: 400,
        loggedProtein: 14,
        loggedCarbs: 64,
        loggedFat: 8,
        loggedFiber: 12,
        loggedMicros: { magnesium: 0.14 },
      },
    });

    // Yesterday (offset -1): 2 servings per_serving
    await seedEncryptedNutritionLog({
      foodId: 'food-bar',
      date: localTimeOnOffsetDay(-1, 17),
      amount: 2,
      snapshotBasis: 'per_serving',
      snapshot: {
        loggedFoodName: 'Protein Bar',
        loggedCalories: 210,
        loggedProtein: 20,
        loggedCarbs: 22,
        loggedFat: 6,
        loggedFiber: 5,
        loggedMicros: { sodium: 0.18, sugar: 3, saturatedFat: 2.5 },
      },
    });

    // Today (offset 0): MUST be excluded
    await seedEncryptedNutritionLog({
      foodId: 'food-bar',
      date: localTimeOnOffsetDay(0, 8),
      amount: 1,
      snapshotBasis: 'per_serving',
      snapshot: {
        loggedFoodName: 'Protein Bar',
        loggedCalories: 210,
        loggedProtein: 20,
        loggedCarbs: 22,
        loggedFat: 6,
        loggedFiber: 5,
      },
    });

    // Before 14-day window (offset -15): MUST be excluded
    await seedEncryptedNutritionLog({
      foodId: 'food-oats',
      date: localTimeOnOffsetDay(-15, 12),
      amount: 100,
      snapshotBasis: 'per_100g',
      snapshot: {
        loggedFoodName: 'Rolled Oats',
        loggedCalories: 380,
        loggedProtein: 13,
        loggedCarbs: 66,
        loggedFat: 7,
        loggedFiber: 10,
      },
    });

    // Soft-deleted log inside window: MUST be excluded
    await seedEncryptedNutritionLog({
      foodId: 'food-bar',
      date: localTimeOnOffsetDay(-3, 15),
      amount: 1,
      snapshotBasis: 'per_serving',
      snapshot: {
        loggedFoodName: 'Protein Bar',
        loggedCalories: 210,
        loggedProtein: 20,
        loggedCarbs: 22,
        loggedFat: 6,
        loggedFiber: 5,
      },
      deletedAt: NOW_MS,
    });

    const result = await DietQualityRepository.fetchWindowData(NOW);

    expect(result.entries).toHaveLength(3);

    const dayMinus12 = utcDayKeyFromLocalDate(localCalendarDayPlusDays(NOW, -12));
    const dayMinus5 = utcDayKeyFromLocalDate(localCalendarDayPlusDays(NOW, -5));
    const dayMinus1 = utcDayKeyFromLocalDate(localCalendarDayPlusDays(NOW, -1));

    const prevOats = result.entries.find((e) => e.dayKey === dayMinus12);
    expect(prevOats).toBeDefined();
    expect(prevOats!.calories).toBeCloseTo(570, 6);
    expect(prevOats!.protein).toBeCloseTo(19.5, 6);
    expect(prevOats!.carbs).toBeCloseTo(99, 6);
    expect(prevOats!.fat).toBeCloseTo(10.5, 6);
    expect(prevOats!.fiber).toBeCloseTo(15, 6);
    expect(prevOats!.micros).toEqual({
      sodium: expect.closeTo(0.015, 6),
      potassium: expect.closeTo(0.6, 6),
      saturatedFat: expect.closeTo(1.8, 6),
      sugar: expect.closeTo(1.5, 6),
    });

    const portionOats = result.entries.find((e) => e.dayKey === dayMinus5);
    expect(portionOats).toBeDefined();
    expect(portionOats!.calories).toBeCloseTo(600, 6);
    expect(portionOats!.fiber).toBeCloseTo(18, 6);
    expect(portionOats!.micros).toEqual({ magnesium: expect.closeTo(0.21, 6) });

    const bar = result.entries.find((e) => e.dayKey === dayMinus1);
    expect(bar).toBeDefined();
    expect(bar!.calories).toBeCloseTo(420, 6);
    expect(bar!.protein).toBeCloseTo(40, 6);
    expect(bar!.carbs).toBeCloseTo(44, 6);
    expect(bar!.fat).toBeCloseTo(12, 6);
    expect(bar!.fiber).toBeCloseTo(10, 6);
    expect(bar!.micros).toEqual({
      sodium: expect.closeTo(0.36, 6),
      sugar: expect.closeTo(6, 6),
      saturatedFat: expect.closeTo(5, 6),
    });
  });

  it('falls back to food.micros when the log has no logged_micros_json snapshot', async () => {
    await seedFood({
      id: 'food-yogurt',
      name: 'Greek Yogurt',
      source: 'usda',
      micros: {
        calcium: 0.11,
        potassium: 0.14,
        saturatedFat: 0.2,
        sodium: 0.036,
        sugar: 3.2,
      },
    });

    await seedEncryptedNutritionLog({
      foodId: 'food-yogurt',
      date: localTimeOnOffsetDay(-2, 10),
      amount: 250,
      snapshotBasis: 'per_100g',
      snapshot: {
        loggedFoodName: 'Greek Yogurt',
        loggedCalories: 59,
        loggedProtein: 10,
        loggedCarbs: 3.6,
        loggedFat: 0.4,
        loggedFiber: 0,
        loggedMicros: undefined,
      },
    });

    const result = await DietQualityRepository.fetchWindowData(NOW);

    expect(result.entries).toHaveLength(1);
    const [entry] = result.entries;
    expect(entry.fromSnapshotMicros).toBe(false);
    expect(entry.micros).toEqual({
      calcium: expect.closeTo(0.275, 6),
      potassium: expect.closeTo(0.35, 6),
      saturatedFat: expect.closeTo(0.5, 6),
      sodium: expect.closeTo(0.09, 6),
      sugar: expect.closeTo(8, 6),
    });
    expect(entry.currentFoodMicros).toEqual(
      expect.objectContaining({
        calcium: 0.11,
        potassium: 0.14,
        saturatedFat: 0.2,
        sodium: 0.036,
        sugar: 3.2,
      })
    );
  });

  it('preserves fromSnapshotMicros: true and attaches currentFoodMicros, foodSource, and isAiGenerated in one batched food query', async () => {
    const fetchMapByIdsSpy = jest.spyOn(queryByIds, 'fetchMapByIds');

    await seedFood({
      id: 'food-ai-bowl',
      name: 'AI Salmon Bowl',
      source: 'ai',
      isAiGenerated: true,
      micros: { potassium: 0.45, iron: 0.002, sodium: 0.15 },
    });
    await seedFood({
      id: 'food-apple',
      name: 'Apple',
      source: 'usda',
      isAiGenerated: false,
      micros: { potassium: 0.107 },
      deletedAt: NOW_MS,
    });

    await seedEncryptedNutritionLog({
      foodId: 'food-ai-bowl',
      date: localTimeOnOffsetDay(-4, 19),
      amount: 200,
      snapshotBasis: 'per_100g',
      snapshot: {
        loggedFoodName: 'AI Salmon Bowl',
        loggedCalories: 180,
        loggedProtein: 16,
        loggedCarbs: 14,
        loggedFat: 6,
        loggedFiber: 2,
        // Old snapshot zero for potassium while current food has 0.45
        loggedMicros: { potassium: 0, sodium: 0.15 },
      },
    });
    await seedEncryptedNutritionLog({
      foodId: 'food-apple',
      date: localTimeOnOffsetDay(-2, 15),
      amount: 100,
      snapshotBasis: 'per_100g',
      snapshot: {
        loggedFoodName: 'Apple',
        loggedCalories: 52,
        loggedProtein: 0.3,
        loggedCarbs: 14,
        loggedFat: 0.2,
        loggedFiber: 2.4,
        loggedMicros: { potassium: 0.107 },
      },
    });

    const result = await DietQualityRepository.fetchWindowData(NOW);

    expect(fetchMapByIdsSpy).toHaveBeenCalledTimes(1);
    expect(fetchMapByIdsSpy).toHaveBeenCalledWith(
      'foods',
      'id',
      expect.arrayContaining(['food-ai-bowl', 'food-apple'])
    );

    const aiEntry = result.entries.find((e) => e.foodId === 'food-ai-bowl');
    expect(aiEntry).toBeDefined();
    expect(aiEntry!.fromSnapshotMicros).toBe(true);
    expect(aiEntry!.foodSource).toBe('ai');
    expect(aiEntry!.isAiGenerated).toBe(true);
    expect(aiEntry!.micros).toEqual({
      potassium: 0,
      sodium: expect.closeTo(0.3, 6),
    });
    expect(aiEntry!.currentFoodMicros).toEqual(
      expect.objectContaining({
        potassium: 0.45,
        iron: 0.002,
        sodium: 0.15,
      })
    );

    // Deleted food is still resolved for source/micros metadata
    const appleEntry = result.entries.find((e) => e.foodId === 'food-apple');
    expect(appleEntry).toBeDefined();
    expect(appleEntry!.foodName).toBe('Apple');
    expect(appleEntry!.foodSource).toBe('usda');
    expect(appleEntry!.isAiGenerated).toBe(false);
  });

  it('reads latest encrypted weight, height, and goal weight for proteinReferenceWeightKg, returns null without weight, and preserves null vs exact ageYears', async () => {
    // 1. No user, no weight -> default gender ('other'), ageYears: null, proteinReferenceWeightKg: null
    const emptyProfileResult = await DietQualityRepository.fetchWindowData(NOW);
    expect(emptyProfileResult.profile).toEqual({
      gender: 'other',
      ageYears: null,
      proteinReferenceWeightKg: null,
    });

    // 2. User with unset dateOfBirth and no weight -> ageYears stays null
    await seedUser({ gender: 'female', dateOfBirth: null, syncId: 'sync-no-dob' });
    const noDobResult = await DietQualityRepository.fetchWindowData(NOW);
    expect(noDobResult.profile).toEqual({
      gender: 'female',
      ageYears: null,
      proteinReferenceWeightKg: null,
    });

    // 3. User with exact birthday (28 years old on NOW), encrypted weight (120 kg) & height (180 cm), no goal weight
    await clearCurrentUserSyncId();
    await database.write(async () => {
      await database.unsafeResetDatabase();
    });
    const dob28 = new Date(1998, 9, 20).getTime();
    await seedUser({ gender: 'female', dateOfBirth: dob28, syncId: 'sync-28' });
    // Older weight + deleted newer weight should both lose to latest active weight
    await seedEncryptedMetric({
      type: 'weight',
      value: 100,
      unit: 'kg',
      date: localTimeOnOffsetDay(-20),
    });
    await seedEncryptedMetric({
      type: 'weight',
      value: 120,
      unit: 'kg',
      date: localTimeOnOffsetDay(-5),
    });
    await seedEncryptedMetric({
      type: 'weight',
      value: 60,
      unit: 'kg',
      date: localTimeOnOffsetDay(-1),
      deletedAt: NOW_MS,
    });
    await seedEncryptedMetric({
      type: 'height',
      value: 180,
      unit: 'cm',
      date: localTimeOnOffsetDay(-10),
    });

    const cappedWeightResult = await DietQualityRepository.fetchWindowData(NOW);
    expect(cappedWeightResult.profile.gender).toBe('female');
    expect(cappedWeightResult.profile.ageYears).toBe(28);
    expect(cappedWeightResult.profile.proteinReferenceWeightKg).toBeCloseTo(
      proteinReferenceWeightKg(120, { heightCm: 180 }),
      5
    );

    // 4. Active nutrition goal targetWeight overrides height/weight cap; superseded goal is ignored
    await seedNutritionGoal({
      targetWeight: 70,
      effectiveUntil: NOW_MS - 1000,
      createdAt: NOW_MS - 10_000,
    });
    await seedNutritionGoal({
      targetWeight: 82,
      effectiveUntil: null,
      createdAt: NOW_MS,
    });

    const goalWeightResult = await DietQualityRepository.fetchWindowData(NOW);
    expect(goalWeightResult.profile.proteinReferenceWeightKg).toBe(82);
  });

  it('does not call decryptOptionalString on logged_food_name', async () => {
    await seedFood({
      id: 'food-secret',
      name: 'Secret Oats',
      source: 'custom',
    });
    const { rawNameCipher } = await seedEncryptedNutritionLog({
      foodId: 'food-secret',
      date: localTimeOnOffsetDay(-1, 9),
      amount: 100,
      snapshotBasis: 'per_100g',
      snapshot: {
        loggedFoodName: 'Encrypted Snapshot Name',
        loggedCalories: 350,
        loggedProtein: 12,
        loggedCarbs: 60,
        loggedFat: 6,
        loggedFiber: 9,
        loggedMicros: { iron: 0.004 },
      },
    });
    expect(rawNameCipher).toMatch(/^U2FsdGVkX1/);

    const decryptOptionalStringSpy = jest.spyOn(encryptionHelpers, 'decryptOptionalString');
    const decryptNumberSpy = jest.spyOn(encryptionHelpers, 'decryptNumber');
    const decryptJsonSpy = jest.spyOn(encryptionHelpers, 'decryptJson');

    const result = await DietQualityRepository.fetchWindowData(NOW);

    expect(result.entries).toHaveLength(1);
    expect(result.entries[0].foodName).toBe('Secret Oats');
    expect(decryptOptionalStringSpy).not.toHaveBeenCalled();
    expect(decryptOptionalStringSpy).not.toHaveBeenCalledWith(rawNameCipher);
    expect(decryptNumberSpy).toHaveBeenCalledTimes(5);
    expect(decryptJsonSpy).toHaveBeenCalledTimes(1);
  });

  it('prefetches unique food_portions in one batch without per-log portion queries', async () => {
    const fetchMapByIdsSpy = jest.spyOn(queryByIds, 'fetchMapByIds');

    await seedFood({
      id: 'food-whey',
      name: 'Whey Isolate',
      source: 'custom',
      nutritionBasis: 'per_100g',
    });
    const scoopId = await seedPortion('portion-whey-scoop', 'Scoop', 30);

    await seedEncryptedNutritionLog({
      foodId: 'food-whey',
      date: localTimeOnOffsetDay(-2, 10),
      amount: 2,
      portionId: scoopId,
      snapshotBasis: 'per_100g',
      snapshot: {
        loggedFoodName: 'Whey Isolate',
        loggedCalories: 400,
        loggedProtein: 85,
        loggedCarbs: 5,
        loggedFat: 2,
        loggedFiber: 0,
        loggedMicros: { calcium: 0.5 },
      },
    });
    await seedEncryptedNutritionLog({
      foodId: 'food-whey',
      date: localTimeOnOffsetDay(-1, 10),
      amount: 1,
      portionId: scoopId,
      snapshotBasis: 'per_100g',
      snapshot: {
        loggedFoodName: 'Whey Isolate',
        loggedCalories: 400,
        loggedProtein: 85,
        loggedCarbs: 5,
        loggedFat: 2,
        loggedFiber: 0,
        loggedMicros: { calcium: 0.5 },
      },
    });

    const result = await DietQualityRepository.fetchWindowData(NOW);

    expect(result.entries).toHaveLength(2);
    expect(result.entries.map((e) => e.calories).sort((a, b) => a - b)).toEqual([120, 240]);
    expect(fetchMapByIdsSpy).toHaveBeenCalledTimes(2);
    expect(fetchMapByIdsSpy).toHaveBeenCalledWith('foods', 'id', ['food-whey']);
    expect(fetchMapByIdsSpy).toHaveBeenCalledWith('food_portions', 'id', [scoopId]);
  });
});
