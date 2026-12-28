jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('expo-sqlite', () => ({ openDatabaseSync: jest.fn() }));

import '@/database/services/__tests__/cycleTestSetup';

import { database } from '@/database/database-instance';
import type Food from '@/database/models/Food';
import type NutritionLog from '@/database/models/NutritionLog';
import { MigrationService } from '@/database/services/MigrationService';
import { handleError } from '@/utils/handleError';

import { loadLegacyDump } from './loadLegacyDump';

type NutritionSteps = {
  migrateFoods: () => Promise<number>;
  migrateNutritionLogs: () => Promise<number>;
};

// Alike in macro shares to the tomato entries below, and nothing else.
const STRAWBERRY = {
  id: 1,
  deletedAt: null,
  name: 'Strawberry',
  calories: 32,
  protein: 0.7,
  totalCarbohydrate: 7.7,
  totalFat: 0.3,
  fiber: 2,
};

const TOMATO = {
  name: 'Tomato',
  calories: 36,
  protein: 1.8,
  carbohydrate: 7.8,
  fat: 0.4,
  fiber: 2.4,
};

const migrate = async (entries: object[]) => {
  const service = new MigrationService({
    database: loadLegacyDump({
      Food: [STRAWBERRY],
      UserNutrition: entries.map((entry, index) => ({
        id: index + 1,
        deletedAt: null,
        createdAt: `2024-05-0${index + 1}T12:00:00.000Z`,
        date: `2024-05-0${index + 1}T12:00:00.000Z`,
        ...entry,
      })),
    }),
    valuesEncrypted: false,
  }) as unknown as NutritionSteps;

  await service.migrateFoods();
  await service.migrateNutritionLogs();
  expect(handleError).not.toHaveBeenCalled();

  const logs = await database.get<NutritionLog>('nutrition_logs').query().fetch();

  return Promise.all(
    logs
      .sort((first, second) => first.createdAt - second.createdAt)
      .map(async (log) => ({
        amount: log.amount,
        food: (await log.food.fetch()) as Food,
        consumed: await log.getNutrientsAndMicros(),
        snapshot: await log.getDecryptedSnapshot(),
      }))
  );
};

describe('MigrationService 1.x diary entries', () => {
  it('gives an unmatched entry its own food, however alike another food looks', async () => {
    const [entry] = await migrate([{ ...TOMATO, grams: 200 }]);

    expect(entry.food.name).toBe('Tomato');
    expect(entry.food.calories).toBeCloseTo(18);
    expect(entry.food.protein).toBeCloseTo(0.9);
    expect(entry.food.fiber).toBeCloseTo(1.2);
    expect(entry.amount).toBe(200);
    expect(entry.consumed.calories).toBeCloseTo(36);
  });

  it('keeps an unmatched entry without grams as one portion of its own food', async () => {
    const [entry] = await migrate([TOMATO]);

    expect(entry.food.name).toBe('Tomato');
    expect(entry.food.calories).toBeCloseTo(36);
    expect(entry.amount).toBe(100);
    expect(entry.consumed.calories).toBeCloseTo(36);
  });

  it('gives an entry without a name its own food', async () => {
    const [entry] = await migrate([{ ...TOMATO, name: '' }]);

    expect(entry.food.name).toBe('Unknown food');
    expect(entry.snapshot.loggedFoodName).toBeUndefined();
    expect(entry.amount).toBe(100);
    expect(entry.consumed.calories).toBeCloseTo(36);
  });

  it('does not work out grams from a food that was made without them', async () => {
    const [first, second] = await migrate([
      { ...TOMATO, calories: 500 },
      { ...TOMATO, calories: 250 },
    ]);

    expect(second.food.id).toBe(first.food.id);
    expect([first.amount, second.amount]).toEqual([100, 100]);
    expect(second.consumed.calories).toBeCloseTo(250);
  });

  it('works out grams from a food of the same name that was made with them', async () => {
    const [first, second] = await migrate([
      { ...TOMATO, grams: 200 },
      { ...TOMATO, calories: 9 },
    ]);

    expect(second.food.id).toBe(first.food.id);
    expect(second.amount).toBeCloseTo(50);
  });

  it('stores the whole-entry sugar, fats and alcohol of 1.x per 100 g', async () => {
    const totals = {
      sugar: 20,
      saturatedFat: 5,
      monounsaturatedFat: 2.5,
      polyunsaturatedFat: 1,
      transFat: 0.5,
      unsaturatedFat: 3.5,
      alcohol: 4,
    };
    const [entry] = await migrate([{ ...TOMATO, ...totals, grams: 250 }]);

    for (const [key, total] of Object.entries(totals)) {
      expect(entry.snapshot.loggedMicros?.[key]).toBeCloseTo(total * 0.4);
      expect(entry.consumed.micros[key]).toBeCloseTo(total);
    }
  });

  it('keeps those totals for an entry matched by name whose grams come from the food', async () => {
    const [entry] = await migrate([{ ...TOMATO, name: 'Strawberry', calories: 64, sugar: 10 }]);

    expect(entry.food.name).toBe('Strawberry');
    expect(entry.amount).toBeCloseTo(200);
    expect(entry.consumed.micros.sugar).toBeCloseTo(10);
  });
});
