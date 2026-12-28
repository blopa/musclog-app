jest.mock('@/widgets/resetWidgets', () => ({ resetWidgets: jest.fn(async () => {}) }));
import '@/database/services/__tests__/cycleTestSetup';

import { database } from '@/database/database-instance';
import { decryptJson, encryptJson, encryptNumber } from '@/database/encryptionHelpers';
import type Food from '@/database/models/Food';
import type { FoodNutritionBasis, MicrosData } from '@/database/models/Food';
import type NutritionLog from '@/database/models/NutritionLog';
import { StoredMicrosRepair } from '@/database/services/StoredMicrosRepair';

const CREATED_AT = 1_700_000_000_000;

const UNUSED_IN_1X = [
  'zinc',
  'vitaminK',
  'vitaminC',
  'vitaminB12',
  'vitaminA',
  'vitaminE',
  'thiamin',
  'selenium',
  'vitaminB6',
  'pantothenicAcid',
  'niacin',
  'calcium',
  'iodine',
  'molybdenum',
  'vitaminD',
  'manganese',
  'magnesium',
  'folicAcid',
  'copper',
  'iron',
  'chromium',
  'caffeine',
  'cholesterol',
  'phosphorus',
  'chloride',
  'folate',
  'biotin',
  'sodium',
  'riboflavin',
  'potassium',
];

const upgradeZeros = (): MicrosData => Object.fromEntries(UNUSED_IN_1X.map((key) => [key, 0]));

const createFood = (source: string, micros: MicrosData, nutritionBasis?: FoodNutritionBasis) =>
  database.write(() =>
    database.get<Food>('foods').create((record) => {
      record.name = 'Food';
      record.calories = 10;
      record.protein = 0;
      record.carbs = 0;
      record.fat = 0;
      record.fiber = 0;
      record.source = source as Food['source'];
      record.nutritionBasis = nutritionBasis;
      record.isAiGenerated = false;
      record.micros = micros;
      record.createdAt = CREATED_AT;
      record.updatedAt = CREATED_AT;
    })
  );

const createLog = async (foodId: string, micros: MicrosData, carbs = 0) => {
  const cipher = await encryptJson(micros);
  const carbsCipher = await encryptNumber(carbs);

  return database.write(() =>
    database.get<NutritionLog>('nutrition_logs').create((record) => {
      record.foodId = foodId;
      record.loggedMicrosRaw = cipher;
      record.loggedCarbsRaw = carbsCipher;
      record.createdAt = CREATED_AT;
      record.updatedAt = CREATED_AT;
    })
  );
};

const foodMicros = async (id: string) =>
  JSON.parse(
    JSON.stringify((await database.get<Food>('foods').find(id)).micros ?? {})
  ) as MicrosData;

const logMicros = async (id: string) =>
  (await decryptJson(
    (await database.get<NutritionLog>('nutrition_logs').find(id)).loggedMicrosRaw!
  )) as MicrosData;

beforeEach(async () => {
  await database.write(() => database.unsafeResetDatabase());
});

describe('StoredMicrosRepair', () => {
  it('drops the zeros a 1.x upgrade stored for unknown values, in foods and their logs', async () => {
    const food = await createFood('user', { ...upgradeZeros(), sodium: 0.2 });
    const log = await createLog(food.id, { ...upgradeZeros(), sugar: 3 });

    await expect(StoredMicrosRepair.run()).resolves.toBe(2);

    expect(await foodMicros(food.id)).toEqual({ sodium: 0.2 });
    expect(await logMicros(log.id)).toEqual({ sugar: 3 });
  });

  it('keeps zeros that a source really stated', async () => {
    const oil = await createFood('usda', upgradeZeros());
    const typed = await createFood('user', { iron: 0, sodium: 0 });

    await expect(StoredMicrosRepair.run()).resolves.toBe(0);

    expect(await foodMicros(oil.id)).toEqual(upgradeZeros());
    expect(await foodMicros(typed.id)).toEqual({ iron: 0, sodium: 0 });
  });

  it('reads an impossible hand-typed value as the unit the field now shows', async () => {
    const food = await createFood('user', { iron: 2.71, vitaminD: 5, sodium: 500, sugar: 12 });
    const log = await createLog(food.id, { vitaminC: 60 });

    await StoredMicrosRepair.run();

    expect(await foodMicros(food.id)).toEqual({
      iron: 0.00271,
      vitaminD: 0.000005,
      sodium: 0.5,
      sugar: 12,
    });
    expect(await logMicros(log.id)).toEqual({ vitaminC: 0.06 });
  });

  it('removes an impossible value that a provider sent', async () => {
    const food = await createFood('openfood', { zinc: 0.3205, iron: 0.004 });

    await StoredMicrosRepair.run();

    expect(await foodMicros(food.id)).toEqual({ iron: 0.004 });
  });

  it('allows more for a food counted per serving', async () => {
    const soup = await createFood('user', { sodium: 60 }, 'per_serving');
    const typed = await createFood('user', { sodium: 900 }, 'per_serving');

    await StoredMicrosRepair.run();

    expect((await foodMicros(soup.id)).sodium).toBe(60);
    expect((await foodMicros(typed.id)).sodium).toBeCloseTo(0.9, 10);
  });

  it('folds the duplicate monounsaturated field into the one that is read', async () => {
    const only = await createFood('user', { monoFat: 4 });
    const both = await createFood('user', { monoFat: 4, monounsaturatedFat: 7 });

    await StoredMicrosRepair.run();

    expect(await foodMicros(only.id)).toEqual({ monounsaturatedFat: 4 });
    expect(await foodMicros(both.id)).toEqual({ monounsaturatedFat: 7 });
  });

  it('repairs a diary entry whose food needs nothing', async () => {
    const food = await createFood('user', { sugar: 2 });
    const log = await createLog(food.id, { iron: 2.71 });

    await expect(StoredMicrosRepair.run()).resolves.toBe(1);

    expect(await logMicros(log.id)).toEqual({ iron: 0.00271 });
  });

  it('does not take a diary entry without a food for hand-typed', async () => {
    const log = await createLog('missing-food', { iron: 2.71, sugar: 3 });

    await StoredMicrosRepair.run();

    expect(await logMicros(log.id)).toEqual({ sugar: 3 });
  });

  it('leaves the totals of an entry with a made-up weight alone', async () => {
    const pizza = await createFood('openfood', { sugar: 4 });
    const log = await createLog(pizza.id, { sugar: 400, saturatedFat: 300 }, 2267);

    await expect(StoredMicrosRepair.run()).resolves.toBe(0);

    expect(await logMicros(log.id)).toEqual({ sugar: 400, saturatedFat: 300 });
  });

  it('still removes an impossible value from an entry with real macros', async () => {
    const cereal = await createFood('openfood', { sugar: 4 });
    const log = await createLog(cereal.id, { zinc: 0.32, iron: 0.004 }, 84);

    await StoredMicrosRepair.run();

    expect(await logMicros(log.id)).toEqual({ iron: 0.004 });
  });

  it('does nothing the second time', async () => {
    await createFood('user', { ...upgradeZeros(), sugar: 2, iron: 0 });

    await StoredMicrosRepair.run();

    await expect(StoredMicrosRepair.run()).resolves.toBe(0);
  });
});
