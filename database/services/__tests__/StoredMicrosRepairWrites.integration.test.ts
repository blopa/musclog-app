jest.mock('@/widgets/resetWidgets', () => ({ resetWidgets: jest.fn(async () => {}) }));
import '@/database/services/__tests__/cycleTestSetup';

import { database } from '@/database/database-instance';
import { decryptJson, encryptJson, encryptNumber } from '@/database/encryptionHelpers';
import type Food from '@/database/models/Food';
import type { MicrosData } from '@/database/models/Food';
import type NutritionLog from '@/database/models/NutritionLog';
import { MAX_BATCH_OPERATIONS } from '@/database/queryByIds';
import { StoredMicrosRepair } from '@/database/services/StoredMicrosRepair';

const BIRTH = 1_760_000_000_000;
const BEFORE_BIRTH = 1_700_000_000_000;

beforeEach(async () => {
  await database.write(() => database.unsafeResetDatabase());
});

const runRepair = () => StoredMicrosRepair.run(Date.now() + 1000);

async function createOneXDiary(count: number): Promise<NutritionLog[]> {
  const micros = await encryptJson({ sugar: 20, saturatedFat: 9 });
  const carbs = await encryptNumber(10);
  const fat = await encryptNumber(4);

  return database.write(async () => {
    const birth = database.get('settings').prepareCreate((record) => {
      Object.assign(record, { type: 'test', value: '', createdAt: BIRTH, updatedAt: BIRTH });
    });
    const logs = Array.from({ length: count }, () =>
      database.get<NutritionLog>('nutrition_logs').prepareCreate((record) => {
        record.foodId = 'food';
        record.type = 'snack';
        record.date = BEFORE_BIRTH;
        record.amount = 300;
        record.loggedMicrosRaw = micros;
        record.loggedCarbsRaw = carbs;
        record.loggedFatRaw = fat;
        record.createdAt = BEFORE_BIRTH;
        record.updatedAt = BEFORE_BIRTH;
      })
    );

    await database.batch(birth, ...logs);

    return logs;
  });
}

const createFood = (source: 'openfood' | 'foundation', micros: MicrosData) =>
  database.write(() =>
    database.get<Food>('foods').create((record) => {
      record.name = 'Food';
      record.calories = 10;
      record.protein = 0;
      record.carbs = 0;
      record.fat = 0;
      record.fiber = 0;
      record.source = source;
      record.isAiGenerated = false;
      record.micros = micros;
      record.createdAt = BEFORE_BIRTH;
      record.updatedAt = BEFORE_BIRTH;
    })
  );

const sugarOf = async (id: string) => {
  const log = await database.get<NutritionLog>('nutrition_logs').find(id);

  return ((await decryptJson(log.loggedMicrosRaw!)) as MicrosData).sugar;
};

it('writes every conversion in one batch, so a killed app leaves none half done', async () => {
  await createOneXDiary(MAX_BATCH_OPERATIONS + 1);
  const batch = jest.spyOn(database, 'batch');

  await runRepair();

  expect(batch).toHaveBeenCalledTimes(1);
});

it('changes nothing when the write fails, then converts exactly once', async () => {
  const [log] = await createOneXDiary(1);
  const food = await createFood('openfood', { sodium: 500 });
  const batch = jest.spyOn(database, 'batch').mockRejectedValueOnce(new Error('disk full'));

  await expect(runRepair()).rejects.toThrow('disk full');

  expect(await sugarOf(log.id)).toBe(20);
  expect((await database.get<Food>('foods').find(food.id)).micros).toEqual({ sodium: 500 });
  batch.mockRestore();

  await runRepair();

  expect(await sugarOf(log.id)).toBeCloseTo(20 / 3, 10);
  expect((await database.get<Food>('foods').find(food.id)).micros).toEqual({ sodium: 0.5 });
});

it('leaves a repaired built-in food looking untouched', async () => {
  const builtIn = await createFood('foundation', { zinc: 0.32, iron: 0.004 });

  await runRepair();

  const food = await database.get<Food>('foods').find(builtIn.id);
  expect(food.micros).toEqual({ iron: 0.004 });
  expect(food.updatedAt).toBe(food.createdAt);
});
