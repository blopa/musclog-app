jest.mock('@/widgets/resetWidgets', () => ({ resetWidgets: jest.fn(async () => {}) }));
import '@/database/services/__tests__/cycleTestSetup';

import { database } from '@/database/database-instance';
import { encryptJson, decryptJson } from '@/database/encryptionHelpers';
import type Food from '@/database/models/Food';
import type { MicrosData } from '@/database/models/Food';
import type NutritionLog from '@/database/models/NutritionLog';
import type SavedForLaterItem from '@/database/models/SavedForLaterItem';
import { StoredMicrosRepair } from '@/database/services/StoredMicrosRepair';

const CREATED_AT = 1_700_000_000_000;

const createFood = (
  source: string,
  micros: MicrosData | undefined,
  extra: { updatedAt?: number } = {}
) =>
  database.write(() =>
    database.get<Food>('foods').create((record) => {
      record.name = 'Food';
      record.calories = 10;
      record.protein = 0;
      record.carbs = 0;
      record.fat = 0;
      record.fiber = 0;
      record.source = source as Food['source'];
      record.isAiGenerated = false;
      record.micros = micros;
      record.createdAt = CREATED_AT;
      record.updatedAt = extra.updatedAt ?? CREATED_AT;
    })
  );

const createLog = async (foodId: string, micros: MicrosData, updatedAt = CREATED_AT) => {
  const cipher = await encryptJson(micros);
  return database.write(() =>
    database.get<NutritionLog>('nutrition_logs').create((record) => {
      record.foodId = foodId;
      record.loggedMicrosRaw = cipher;
      record.createdAt = CREATED_AT;
      record.updatedAt = updatedAt;
    })
  );
};

const createSaved = async (foodId: string, micros: MicrosData) => {
  const cipher = await encryptJson(micros);
  return database.write(() =>
    database.get<SavedForLaterItem>('saved_for_later_items').create((record) => {
      record.foodId = foodId;
      record.loggedMicrosRaw = cipher;
      record.createdAt = CREATED_AT;
      record.updatedAt = CREATED_AT;
    })
  );
};

const reloadFood = (id: string) => database.get<Food>('foods').find(id);

const foodMicros = async (id: string) =>
  JSON.parse(JSON.stringify((await reloadFood(id)).micros ?? {})) as MicrosData;

const logMicros = async (id: string) =>
  (await decryptJson(
    (await database.get<NutritionLog>('nutrition_logs').find(id)).loggedMicrosRaw!
  )) as MicrosData;

const runRepair = () => StoredMicrosRepair.run(Date.now() + 1000);

beforeEach(async () => {
  await database.write(() => database.unsafeResetDatabase());
});

describe('StoredMicrosRepair on minerals saved in milligrams', () => {
  it('divides the milligram values of an Open Food Facts food', async () => {
    const food = await createFood('openfood', { calcium: 140, potassium: 160, cholesterol: 12 });

    await expect(runRepair()).resolves.toBe(1);

    expect(await foodMicros(food.id)).toEqual({
      calcium: 0.14,
      potassium: 0.16,
      cholesterol: 0.012,
    });
  });

  it('divides the sodium of a USDA food', async () => {
    const food = await createFood('usda', { sodium: 500 });

    await runRepair();

    expect((await foodMicros(food.id)).sodium).toBe(0.5);
  });

  it('divides the sodium of an untouched musclog food, including a small value', async () => {
    const salty = await createFood('musclog', { sodium: 196.5 });
    const small = await createFood('musclog', { sodium: 3 });

    await runRepair();

    expect((await foodMicros(salty.id)).sodium).toBeCloseTo(0.1965, 10);
    expect((await foodMicros(small.id)).sodium).toBeCloseTo(0.003, 10);
  });

  it('keeps small sodium on an edited musclog food but divides a large one', async () => {
    const small = await createFood('musclog', { sodium: 0.35 }, { updatedAt: CREATED_AT + 1 });
    const three = await createFood('musclog', { sodium: 3 }, { updatedAt: CREATED_AT + 1 });
    const large = await createFood('musclog', { sodium: 196.5 }, { updatedAt: CREATED_AT + 1 });

    await runRepair();

    expect((await foodMicros(small.id)).sodium).toBe(0.35);
    expect((await foodMicros(three.id)).sodium).toBe(3);
    expect((await foodMicros(large.id)).sodium).toBeCloseTo(0.1965, 10);
  });

  it('reads milligrams only in foods from an imported source', async () => {
    const foods = await Promise.all(
      ['user', 'cnf', 'foundation'].map((source) => createFood(source, { sodium: 3 }))
    );

    await expect(runRepair()).resolves.toBe(0);

    for (const food of foods) {
      expect(await foodMicros(food.id)).toEqual({ sodium: 3 });
    }
  });

  it('writes nothing on a second run and keeps a salt sodium at 38.8', async () => {
    const food = await createFood('musclog', { sodium: 38800 });
    const cutoff = Date.now() + 1000;

    await expect(StoredMicrosRepair.run(cutoff)).resolves.toBe(1);
    expect((await foodMicros(food.id)).sodium).toBeCloseTo(38.8, 10);

    await expect(StoredMicrosRepair.run(cutoff)).resolves.toBe(0);
    expect((await foodMicros(food.id)).sodium).toBeCloseTo(38.8, 10);
  });

  it('repairs the encrypted micros of a logged usda food', async () => {
    const food = await createFood('usda', { sodium: 388 });
    const log = await createLog(food.id, { sodium: 388, sugar: 1 });

    await runRepair();

    expect(await logMicros(log.id)).toEqual({ sodium: 0.388, sugar: 1 });
  });

  it('divides the sodium of a log that equals the old value of an untouched musclog food', async () => {
    const food = await createFood('musclog', { sodium: 3 });
    const log = await createLog(food.id, { sodium: 3 });

    await runRepair();

    expect((await logMicros(log.id)).sodium).toBeCloseTo(0.003, 10);
  });

  it('repairs the encrypted micros of a saved-for-later openfood item', async () => {
    const food = await createFood('openfood', { calcium: 140 });
    const saved = await createSaved(food.id, { calcium: 140 });

    await runRepair();

    const stored = await decryptJson(
      (await database.get<SavedForLaterItem>('saved_for_later_items').find(saved.id))
        .loggedMicrosRaw!
    );
    expect(stored).toEqual({ calcium: 0.14 });
  });

  it('does not rewrite a log whose values are all within limits', async () => {
    const food = await createFood('usda', { sodium: 20 });
    const log = await createLog(food.id, { sodium: 20, sugar: 1 });

    await runRepair();

    const stored = await database.get<NutritionLog>('nutrition_logs').find(log.id);
    expect(stored.updatedAt).toBe(CREATED_AT);
    expect(await logMicros(log.id)).toEqual({ sodium: 20, sugar: 1 });
  });
});
