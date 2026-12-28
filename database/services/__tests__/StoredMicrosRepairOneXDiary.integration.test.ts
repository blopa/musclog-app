jest.mock('@/widgets/resetWidgets', () => ({ resetWidgets: jest.fn(async () => {}) }));
import '@/database/services/__tests__/cycleTestSetup';

import { database } from '@/database/database-instance';
import { decryptJson, encryptJson, encryptNumber } from '@/database/encryptionHelpers';
import type { MicrosData } from '@/database/models/Food';
import type NutritionLog from '@/database/models/NutritionLog';
import { StoredMicrosRepair } from '@/database/services/StoredMicrosRepair';

const BIRTH = 1_760_000_000_000;
const BEFORE_BIRTH = 1_700_000_000_000;
const AFTER_BIRTH = 1_770_000_000_000;

const createSettingsRow = (createdAt: number) =>
  database.write(() =>
    database.get('settings').create((record) => {
      Object.assign(record, { type: 'test', value: '', createdAt, updatedAt: createdAt });
    })
  );

const createLog = async ({
  micros,
  amount = 300,
  carbs = 10,
  fat = 4,
  createdAt = BEFORE_BIRTH,
  portionId,
  snapshotBasis,
}: {
  micros: MicrosData;
  amount?: number;
  carbs?: number;
  fat?: number;
  createdAt?: number;
  portionId?: string;
  snapshotBasis?: 'per_100g' | 'per_serving';
}) => {
  const microsCipher = await encryptJson(micros);
  const carbsCipher = await encryptNumber(carbs);
  const fatCipher = await encryptNumber(fat);

  return database.write(() =>
    database.get<NutritionLog>('nutrition_logs').create((record) => {
      record.foodId = 'food';
      record.type = 'snack';
      record.date = createdAt;
      record.amount = amount;
      record.portionId = portionId;
      record.snapshotBasis = snapshotBasis;
      record.loggedMicrosRaw = microsCipher;
      record.loggedCarbsRaw = carbsCipher;
      record.loggedFatRaw = fatCipher;
      record.createdAt = createdAt;
      record.updatedAt = createdAt;
    })
  );
};

const microsOf = async (log: NutritionLog) =>
  (await decryptJson(log.loggedMicrosRaw!)) as MicrosData;

beforeEach(async () => {
  await database.write(() => database.unsafeResetDatabase());
});

const runRepair = () => StoredMicrosRepair.run(Date.now() + 1000);

describe('StoredMicrosRepair on 1.x diary totals', () => {
  it('converts an older 1.x diary entry to per 100 g', async () => {
    await createSettingsRow(BIRTH);
    const log = await createLog({ micros: { sugar: 20, saturatedFat: 9 } });

    await expect(runRepair()).resolves.toBe(1);

    const micros = await microsOf(await database.get<NutritionLog>('nutrition_logs').find(log.id));
    expect(micros.sugar).toBeCloseTo(20 / 3, 10);
    expect(micros.saturatedFat).toBeCloseTo(3, 10);
  });

  it('leaves entries the upgrade or the app wrote untouched', async () => {
    await createSettingsRow(BIRTH);
    const totals = { sugar: 20, saturatedFat: 9 };
    const afterBirth = await createLog({ micros: totals, createdAt: AFTER_BIRTH });
    const withSodium = await createLog({ micros: { ...totals, sodium: 1 } });
    const withPortion = await createLog({ micros: totals, portionId: 'portion' });
    const perServing = await createLog({ micros: totals, snapshotBasis: 'per_serving' });

    await runRepair();

    const expected: [NutritionLog, MicrosData][] = [
      [afterBirth, totals],
      [withSodium, { ...totals, sodium: 1 }],
      [withPortion, totals],
      [perServing, totals],
    ];
    for (const [log, micros] of expected) {
      expect(
        await microsOf(await database.get<NutritionLog>('nutrition_logs').find(log.id))
      ).toEqual(micros);
    }
  });

  it('resolves 0 when no birth row exists', async () => {
    await createLog({ micros: { sugar: 20, saturatedFat: 9 } });

    await expect(runRepair()).resolves.toBe(0);
  });

  it('does nothing the second time', async () => {
    await createSettingsRow(BIRTH);
    await createLog({ micros: { sugar: 20, saturatedFat: 9 } });

    await runRepair();

    await expect(runRepair()).resolves.toBe(0);
  });
});
