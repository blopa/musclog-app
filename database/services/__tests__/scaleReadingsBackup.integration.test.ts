jest.mock('@/widgets/resetWidgets', () => ({ resetWidgets: jest.fn(async () => {}) }));
import '@/database/services/__tests__/cycleTestSetup';

import { database } from '@/database/database-instance';
import { encryptNumber } from '@/database/encryptionHelpers';
import { dumpRowsToJson } from '@/database/exportDbCore';
import { dumpDatabase } from '@/database/exportDb.web';
import { restoreDatabase } from '@/database/importDb';
import type ScaleReading from '@/database/models/ScaleReading';
import type UserMetric from '@/database/models/UserMetric';
import * as encryption from '@/utils/encryption';
import { decryptDatabaseValue, encryptDatabaseValue } from '@/utils/encryption';

const askToContinue = jest.fn(async () => false);

const READING_JSON = JSON.stringify({ weightKg: 81.4, bodyFatPct: 17.2 });
const READING_ID = 'scale-reading-1';
const METRIC_ID = 'metric-1';

async function seedReadingAndMetric(payload: string) {
  await database.write(async () => {
    await database.get<ScaleReading>('scale_readings').create((rec) => {
      rec._raw.id = READING_ID;
      rec.bleDeviceId = 'device-1';
      rec.measuredAt = 1_700_000_000_000;
      rec.timezone = 'UTC';
      rec.payload = payload;
      rec.memoryKey = null;
      rec.status = 'saved';
      rec.createdAt = 1_700_000_000_000;
      rec.updatedAt = 1_700_000_000_000;
      rec.deletedAt = null;
    });
  });
  const valueRaw = await encryptNumber(81.4);
  await database.write(async () => {
    await database.get<UserMetric>('user_metrics').create((rec) => {
      rec._raw.id = METRIC_ID;
      rec.type = 'weight';
      rec.valueRaw = valueRaw;
      rec.unitRaw = '';
      rec.date = 1_700_000_000_000;
      rec.timezone = 'UTC';
      rec.createdAt = 1_700_000_000_000;
      rec.updatedAt = 1_700_000_000_000;
      rec.scaleReadingId = READING_ID;
    });
  });
}

beforeEach(async () => {
  await database.write(() => database.unsafeResetDatabase());
});

describe('scale readings in the JSON backup', () => {
  it('exports the reading decrypted and keeps the metric link', async () => {
    await seedReadingAndMetric(await encryptDatabaseValue(READING_JSON));

    const parsed = JSON.parse(await dumpDatabase());

    expect(parsed.scale_readings).toHaveLength(1);
    expect(parsed.scale_readings[0]).toMatchObject({ payload: READING_JSON, _decrypted: true });
    expect(parsed.user_metrics[0].scale_reading_id).toBe(READING_ID);
  });

  it('restores the reading re-encrypted and the metric still names it', async () => {
    await seedReadingAndMetric(await encryptDatabaseValue(READING_JSON));
    const dump = await dumpDatabase();

    await database.write(() => database.unsafeResetDatabase());
    await restoreDatabase(dump, { askToContinue });

    const [reading] = await database.get<ScaleReading>('scale_readings').query().fetch();
    expect(reading.payload).not.toContain('81.4');
    expect(reading.payload).toMatch(/^U2FsdGVkX1/);
    expect(await decryptDatabaseValue(reading.payload)).toBe(READING_JSON);

    const [metric] = await database.get<UserMetric>('user_metrics').query().fetch();
    expect(metric.scaleReadingId).toBe(READING_ID);
  });

  it('restores a dump that has no scale_readings table', async () => {
    await seedReadingAndMetric(await encryptDatabaseValue(READING_JSON));
    const parsed = JSON.parse(await dumpDatabase());
    delete parsed.scale_readings;
    parsed._exportVersion = 40;
    parsed.user_metrics[0].scale_reading_id = null;

    await database.write(() => database.unsafeResetDatabase());
    await expect(restoreDatabase(JSON.stringify(parsed), { askToContinue })).resolves.toBe(true);

    expect(await database.get('scale_readings').query().fetchCount()).toBe(0);
    const [metric] = await database.get<UserMetric>('user_metrics').query().fetch();
    expect(metric.scaleReadingId).toBeFalsy();
  });

  it('exports a payload that cannot be decrypted unchanged', async () => {
    const garbage = 'not-a-real-ciphertext';
    await seedReadingAndMetric(garbage);

    const parsed = JSON.parse(await dumpDatabase());

    expect(parsed.scale_readings[0].payload).toBe(garbage);
    expect(parsed.scale_readings[0]._decrypted).toBeUndefined();
  });

  it('does not treat whitespace from a failed decrypt as a plaintext payload', async () => {
    const decryptSpy = jest.spyOn(encryption, 'decryptDatabaseValue').mockResolvedValue(' ');

    try {
      const dump = await dumpRowsToJson({
        scale_readings: [{ payload: 'not-a-real-ciphertext' }],
      });
      const parsed = JSON.parse(dump);

      expect(parsed.scale_readings[0]).toEqual({ payload: 'not-a-real-ciphertext' });
    } finally {
      decryptSpy.mockRestore();
    }
  });
});
