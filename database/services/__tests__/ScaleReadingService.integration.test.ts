import '@/database/services/__tests__/cycleTestSetup';

const mockWriteToHealth = jest.fn();

jest.mock('@/services/healthConnectFitness', () => ({
  writeUserMetricToHealthConnect: (...args: unknown[]) => mockWriteToHealth(...args),
}));

import { database } from '@/database/database-instance';
import type ScaleReading from '@/database/models/ScaleReading';
import type UserMetric from '@/database/models/UserMetric';
import { ScaleReadingService } from '@/database/services/ScaleReadingService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { decryptDatabaseValue } from '@/utils/encryption';
import { parseLedgerPayload } from '@/utils/scales/ledgerPayload';
import type { FinalWeighIn } from '@/utils/scales/types';

const NOW = new Date(2026, 11, 6, 9, 0).getTime();
const MINUTE = 60_000;
const DAY = 86_400_000;
const DEVICE = 'device-1';

const PROFILE = { heightCm: 180, birthDate: new Date(1990, 0, 1), sex: 'male' };
const NO_PROFILE = { heightCm: null, birthDate: null, sex: null };

function reading(overrides: Partial<FinalWeighIn> = {}): FinalWeighIn {
  return {
    adapter: 'QN Scale',
    measuredAt: NOW,
    fromScaleClock: false,
    fromMemory: false,
    weightKg: 77.95,
    impedanceOhm: null,
    composition: {},
    userSlot: null,
    ...overrides,
  };
}

function save(overrides: Partial<FinalWeighIn> = {}, profile = PROFILE) {
  return ScaleReadingService.saveReading({
    scaleDeviceId: DEVICE,
    reading: reading(overrides),
    profile,
    now: NOW,
  });
}

async function ledgerRows() {
  return database.get<ScaleReading>('scale_readings').query().fetch();
}

async function metricRows() {
  const rows = await database.get<UserMetric>('user_metrics').query().fetch();

  return Promise.all(
    rows.map(async (row) => ({
      row,
      type: row.type,
      scaleReadingId: row.scaleReadingId,
      deleted: row.deletedAt != null,
      ...(await row.getDecrypted()),
    }))
  );
}

async function seedWeight(value: number, date: number, deleted = false) {
  const [metric] = await UserMetricService.createMetrics([
    { type: 'weight', value, unit: 'kg', date, timezone: 'UTC' },
  ]);
  if (deleted) {
    await metric.markAsDeleted();
  }

  return metric;
}

beforeEach(async () => {
  await database.write(() => database.unsafeResetDatabase());
  mockWriteToHealth.mockReset();
  mockWriteToHealth.mockResolvedValue(undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('ScaleReadingService.saveReading', () => {
  it('saves the weight and a scale estimated body fat, linked to one ledger row', async () => {
    const result = await save({
      composition: { bodyFat: { value: 18.34, method: 'scaleEstimate' } },
    });

    expect(result.kind).toBe('saved');
    const [ledger] = await ledgerRows();
    expect(ledger).toMatchObject({ bleDeviceId: DEVICE, status: 'saved', measuredAt: NOW });
    const metrics = await metricRows();
    expect(metrics.map((m) => [m.type, m.value, m.scaleReadingId])).toEqual(
      expect.arrayContaining([
        ['weight', 77.95, ledger.id],
        ['body_fat', 18.3, ledger.id],
      ])
    );
    expect(metrics).toHaveLength(2);
    expect(result.kind === 'saved' && result.readingId).toBe(ledger.id);
  });

  it('stores the ledger payload encrypted and readable back', async () => {
    await save({ composition: { bodyFat: { value: 18.3, method: 'scaleEstimate' } } });

    const [ledger] = await ledgerRows();
    expect(ledger.payload).not.toContain('77.95');
    expect(ledger.payload).toMatch(/^U2FsdGVkX1/);
    const payload = parseLedgerPayload(await decryptDatabaseValue(ledger.payload));
    expect(payload).toMatchObject({
      weightKg: 77.95,
      adapter: 'QN Scale',
      composition: { bodyFat: { value: 18.3, method: 'scaleEstimate' } },
    });
  });

  it('saves a weight-only reading as one metric', async () => {
    await save();

    expect((await metricRows()).map((m) => m.type)).toEqual(['weight']);
  });

  it('tells Health Connect a scale recorded it', async () => {
    await save();

    expect(mockWriteToHealth).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'weight', recording: 'scale' })
    );
  });

  it('keeps an impedance body fat out when the profile cannot support it', async () => {
    const result = await save(
      {
        impedanceOhm: 480,
        composition: { bodyFat: { value: 21, method: 'impedanceEstimate' } },
      },
      NO_PROFILE
    );

    expect(result).toMatchObject({
      kind: 'saved',
      dropped: [{ value: 'bodyFat', reason: 'noProfileForFat' }],
    });
    expect((await metricRows()).map((m) => m.type)).toEqual(['weight']);
    const [ledger] = await ledgerRows();
    expect(parseLedgerPayload(await decryptDatabaseValue(ledger.payload))?.composition).toEqual({});
  });

  it('keeps an impedance body fat when the profile has height, sex and birthday', async () => {
    await save({
      impedanceOhm: 480,
      composition: { bodyFat: { value: 21, method: 'impedanceEstimate' } },
    });

    expect((await metricRows()).map((m) => m.type).sort()).toEqual(['body_fat', 'weight']);
  });

  it('never saves a body fat that came from a BMI estimate', async () => {
    const result = await save({
      composition: { bodyFat: { value: 21, method: 'measured' } },
    });

    expect(result).toMatchObject({
      kind: 'saved',
      dropped: [{ value: 'bodyFat', reason: 'methodNotAllowed' }],
    });
    expect((await metricRows()).map((m) => m.type)).toEqual(['weight']);
  });

  it('rejects a weight outside the allowed range and writes nothing', async () => {
    const result = await save({ weightKg: 400 });

    expect(result).toEqual({ kind: 'rejected', reason: 'outOfRange' });
    expect(await ledgerRows()).toHaveLength(0);
    expect(await metricRows()).toHaveLength(0);
  });

  it('reports the same reading twice as a duplicate and writes it once', async () => {
    await save();

    const second = await save({ measuredAt: NOW + 2 * MINUTE, weightKg: 78 });

    expect(second).toEqual({ kind: 'duplicate', of: 'reading' });
    expect(await ledgerRows()).toHaveLength(1);
    expect(await metricRows()).toHaveLength(1);
  });

  it('still matches the weight rows after the scale window has passed', async () => {
    await save();

    const later = await save({ measuredAt: NOW + 4 * MINUTE });

    expect(later).toEqual({ kind: 'duplicate', of: 'metric' });
  });

  it('saves a second reading once the window has passed', async () => {
    await save();

    const later = await save({ measuredAt: NOW + 4 * MINUTE, weightKg: 79.5 });

    expect(later.kind).toBe('saved');
    expect(await ledgerRows()).toHaveLength(2);
  });

  it('collapses two concurrent saves of the same weigh-in into one', async () => {
    const [first, second] = await Promise.all([save(), save()]);

    expect([first.kind, second.kind].sort()).toEqual(['duplicate', 'saved']);
    expect(await ledgerRows()).toHaveLength(1);
    expect(await metricRows()).toHaveLength(1);
  });

  it('treats a history record with the same memory key as a duplicate', async () => {
    await save({ fromMemory: true, fromScaleClock: true, weightKg: 70 });

    const again = await save({ fromMemory: true, fromScaleClock: true, weightKg: 75 });

    expect(again).toEqual({ kind: 'duplicate', of: 'reading' });
  });

  it('links a reading that another app already wrote to the weight rows, without a second row', async () => {
    await seedWeight(77.9, NOW - 2 * MINUTE);

    const result = await save();

    expect(result).toEqual({ kind: 'duplicate', of: 'metric' });
    expect(await ledgerRows()).toHaveLength(0);
    expect(await metricRows()).toHaveLength(1);
  });

  it('keeps a deleted weigh-in deleted', async () => {
    await seedWeight(77.9, NOW - 2 * MINUTE, true);

    const result = await save();

    expect(result).toEqual({ kind: 'duplicate', of: 'deletedMetric' });
    expect((await metricRows()).filter((m) => !m.deleted)).toHaveLength(0);
  });

  it('holds a reading far from the last weight as pending and saves no weight', async () => {
    await seedWeight(60, NOW - DAY);

    const result = await save({ weightKg: 80 });

    expect(result).toMatchObject({
      kind: 'pending',
      reason: 'farFromLast',
      household: { farFromLast: true },
    });
    const [ledger] = await ledgerRows();
    expect(ledger.status).toBe('pending');
    expect(await metricRows()).toHaveLength(1);
    expect(mockWriteToHealth).toHaveBeenCalledTimes(1);
  });

  it('saves a reading close to the last weight', async () => {
    await seedWeight(60, NOW - DAY);

    const result = await save({ weightKg: 62 });

    expect(result.kind).toBe('saved');
  });

  it('lets a change within the threshold grown by an old last weight through', async () => {
    await seedWeight(60, NOW - 30 * DAY);

    const result = await save({ weightKg: 65 });

    expect(result.kind).toBe('saved');
  });

  it('writes the ledger row and the metrics in one batch', async () => {
    const batch = jest.spyOn(database, 'batch');

    await save({ composition: { bodyFat: { value: 18.3, method: 'scaleEstimate' } } });

    expect(batch).toHaveBeenCalledTimes(1);
    const operations = batch.mock.calls[0].flat() as { table: string }[];
    expect(operations.map((record) => record.table).sort()).toEqual([
      'scale_readings',
      'user_metrics',
      'user_metrics',
    ]);
  });

  it('leaves nothing behind when the write fails', async () => {
    jest.spyOn(database, 'batch').mockRejectedValueOnce(new Error('disk full'));

    await expect(save()).rejects.toThrow('disk full');

    expect(await ledgerRows()).toHaveLength(0);
    expect(await metricRows()).toHaveLength(0);
    expect(mockWriteToHealth).not.toHaveBeenCalled();
  });

  it('can save again after a failed write', async () => {
    jest.spyOn(database, 'batch').mockRejectedValueOnce(new Error('disk full'));
    await expect(save()).rejects.toThrow('disk full');

    const retry = await save();

    expect(retry.kind).toBe('saved');
  });
});

describe('ScaleReadingService.undo', () => {
  it('soft-deletes the ledger row and every metric it created', async () => {
    const saved = await save({
      composition: { bodyFat: { value: 18.3, method: 'scaleEstimate' } },
    });
    if (saved.kind !== 'saved') {
      throw new Error('expected a saved reading');
    }

    const result = await ScaleReadingService.undo(saved.readingId, NOW + 1000);

    expect(result).toEqual({ undone: true, metricIds: expect.arrayContaining(saved.metricIds) });
    const [ledger] = await ledgerRows();
    expect(ledger.deletedAt).toBe(NOW + 1000);
    expect((await metricRows()).every((m) => m.deleted)).toBe(true);
  });

  it('lets the person weigh in again after Undo', async () => {
    const saved = await save();
    if (saved.kind !== 'saved') {
      throw new Error('expected a saved reading');
    }
    await ScaleReadingService.undo(saved.readingId, NOW);

    const again = await save({ measuredAt: NOW + MINUTE });

    expect(again.kind).toBe('saved');
    expect((await metricRows()).filter((m) => !m.deleted)).toHaveLength(1);
  });

  it('still treats a repeat within the undo window as the undone reading', async () => {
    const saved = await save();
    if (saved.kind !== 'saved') {
      throw new Error('expected a saved reading');
    }
    await ScaleReadingService.undo(saved.readingId, NOW);

    const again = await save({ measuredAt: NOW + 5_000 });

    expect(again).toEqual({ kind: 'duplicate', of: 'reading' });
    expect((await metricRows()).filter((m) => !m.deleted)).toHaveLength(0);
  });

  it('still blocks a replayed memory reading after Undo', async () => {
    const saved = await save({ fromMemory: true, measuredAt: NOW - 2 * MINUTE });
    if (saved.kind !== 'saved') {
      throw new Error('expected a saved reading');
    }
    await ScaleReadingService.undo(saved.readingId, NOW);

    const replay = await save({ fromMemory: true, measuredAt: NOW - 2 * MINUTE }, PROFILE);

    expect(replay).toEqual({ kind: 'duplicate', of: 'reading' });
  });

  it('a deleted manual weight still blocks', async () => {
    await seedWeight(77.95, NOW, true);

    const again = await save();

    expect(again).toEqual({ kind: 'duplicate', of: 'deletedMetric' });
  });

  it('leaves metrics from other sources alone', async () => {
    await seedWeight(70, NOW - 3 * DAY);
    const saved = await save({ weightKg: 71 });
    if (saved.kind !== 'saved') {
      throw new Error('expected a saved reading');
    }

    await ScaleReadingService.undo(saved.readingId);

    expect((await metricRows()).filter((m) => !m.deleted)).toHaveLength(1);
  });

  it('answers notFound for an unknown id and for one already undone', async () => {
    const saved = await save();
    if (saved.kind !== 'saved') {
      throw new Error('expected a saved reading');
    }
    await ScaleReadingService.undo(saved.readingId);

    expect(await ScaleReadingService.undo('nope')).toEqual({ undone: false, reason: 'notFound' });
    expect(await ScaleReadingService.undo(saved.readingId)).toEqual({
      undone: false,
      reason: 'notFound',
    });
  });

  it('does not undo a reading that was never saved', async () => {
    await seedWeight(60, NOW - DAY);
    const pending = await save({ weightKg: 80 });
    if (pending.kind !== 'pending') {
      throw new Error('expected a pending reading');
    }

    expect(await ScaleReadingService.undo(pending.readingId)).toEqual({
      undone: false,
      reason: 'notSaved',
    });
  });
});

describe('ScaleReadingService pending readings', () => {
  async function pendingReading() {
    await seedWeight(60, NOW - DAY);
    const pending = await save({
      weightKg: 80,
      composition: { bodyFat: { value: 25, method: 'scaleEstimate' } },
    });
    if (pending.kind !== 'pending') {
      throw new Error('expected a pending reading');
    }

    return pending.readingId;
  }

  it('confirming writes the metrics, links them and marks the ledger saved', async () => {
    const readingId = await pendingReading();

    const result = await ScaleReadingService.confirmPending(readingId, NOW + 5000);

    expect(result).toMatchObject({ confirmed: true, readingId });
    const [ledger] = await ledgerRows();
    expect(ledger).toMatchObject({ status: 'saved', updatedAt: NOW + 5000 });
    const linked = (await metricRows()).filter((m) => m.scaleReadingId === readingId);
    expect(linked.map((m) => [m.type, m.value]).sort()).toEqual([
      ['body_fat', 25],
      ['weight', 80],
    ]);
    expect(linked.every((m) => m.date === NOW)).toBe(true);
  });

  it('confirms only once', async () => {
    const readingId = await pendingReading();
    await ScaleReadingService.confirmPending(readingId);

    expect(await ScaleReadingService.confirmPending(readingId)).toEqual({
      confirmed: false,
      reason: 'notPending',
    });
    expect((await metricRows()).filter((m) => m.scaleReadingId === readingId)).toHaveLength(2);
  });

  it('dismissing keeps no weight and still blocks the same reading', async () => {
    const readingId = await pendingReading();

    expect(await ScaleReadingService.dismissPending(readingId, NOW + 1000)).toBe(true);

    const [ledger] = await ledgerRows();
    expect(ledger.status).toBe('dismissed');
    expect((await metricRows()).filter((m) => m.scaleReadingId === readingId)).toHaveLength(0);
    expect(await save({ weightKg: 80.05, measuredAt: NOW + MINUTE })).toEqual({
      kind: 'duplicate',
      of: 'reading',
    });
  });

  it('cannot dismiss or confirm a saved reading', async () => {
    const saved = await save();
    if (saved.kind !== 'saved') {
      throw new Error('expected a saved reading');
    }

    expect(await ScaleReadingService.dismissPending(saved.readingId)).toBe(false);
    expect(await ScaleReadingService.confirmPending(saved.readingId)).toEqual({
      confirmed: false,
      reason: 'notPending',
    });
  });

  it('writes nothing when confirming fails', async () => {
    const readingId = await pendingReading();
    jest.spyOn(database, 'batch').mockRejectedValueOnce(new Error('disk full'));

    await expect(ScaleReadingService.confirmPending(readingId)).rejects.toThrow('disk full');

    const [ledger] = await ledgerRows();
    expect(ledger.status).toBe('pending');
    expect((await metricRows()).filter((m) => m.scaleReadingId === readingId)).toHaveLength(0);
    expect(await ScaleReadingService.confirmPending(readingId)).toMatchObject({ confirmed: true });
  });
});

describe('ScaleReadingService.purgeExpired', () => {
  it('destroys pending and dismissed rows after the purge window and keeps the rest', async () => {
    await seedWeight(60, NOW - 3 * DAY);
    const old = NOW - 10 * DAY;
    const oldPending = await save({ measuredAt: old, weightKg: 90 });
    const oldDismissed = await save({ measuredAt: old + 10 * MINUTE, weightKg: 91 });
    const freshPending = await save({ measuredAt: NOW - 2 * DAY, weightKg: 92 });
    const oldSaved = await save({ measuredAt: NOW - 11 * DAY, weightKg: 60.5 });
    if (
      oldPending.kind !== 'pending' ||
      oldDismissed.kind !== 'pending' ||
      freshPending.kind !== 'pending' ||
      oldSaved.kind !== 'saved'
    ) {
      throw new Error('unexpected setup');
    }
    await ScaleReadingService.dismissPending(oldDismissed.readingId);

    const purged = await ScaleReadingService.purgeExpired(NOW);

    expect(purged).toBe(2);
    expect((await ledgerRows()).map((row) => row.id).sort()).toEqual(
      [freshPending.readingId, oldSaved.readingId].sort()
    );
  });

  it('purges nothing when everything is recent', async () => {
    await seedWeight(60, NOW - DAY);
    await save({ weightKg: 80 });

    expect(await ScaleReadingService.purgeExpired(NOW)).toBe(0);
    expect(await ledgerRows()).toHaveLength(1);
  });
});
