jest.mock('@/widgets/resetWidgets', () => ({ resetWidgets: jest.fn(async () => {}) }));
import '@/database/services/__tests__/cycleTestSetup';

const mockReadRecords = jest.fn();
const mockInsertRecords = jest.fn();
const mockAggregateByDay = jest.fn();

jest.mock('react-native-health-connect', () => ({
  RecordingMethod: { RECORDING_METHOD_MANUAL_ENTRY: 3, RECORDING_METHOD_AUTOMATICALLY_RECORDED: 2 },
  DeviceType: { TYPE_SCALE: 3 },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
const mockCheckAvailability = jest.fn(async () => 'AVAILABLE');

jest.mock('@/services/healthConnect', () => ({
  HealthConnectStatus: {
    NOT_INITIALIZED: 'NOT_INITIALIZED',
    INITIALIZING: 'INITIALIZING',
    AVAILABLE: 'AVAILABLE',
    NOT_SUPPORTED: 'NOT_SUPPORTED',
    NOT_INSTALLED: 'NOT_INSTALLED',
    ERROR: 'ERROR',
  },
  healthConnectService: {
    readRecords: (...args: unknown[]) => mockReadRecords(...args),
    insertRecords: (...args: unknown[]) => mockInsertRecords(...args),
    aggregateRecordsByDay: (...args: unknown[]) => mockAggregateByDay(...args),
    checkAvailability: () => mockCheckAvailability(),
    hasPermissionForRecordType: jest.fn(async () => true),
  },
}));

import { Q } from '@nozbe/watermelondb';

import {
  CONNECT_HEALTH_DATA_SETTING_TYPE,
  READ_HEALTH_DATA_SETTING_TYPE,
  WRITE_HEALTH_DATA_SETTING_TYPE,
} from '@/constants/settings';
import { database } from '@/database/database-instance';
import { encryptUserMetricFields } from '@/database/encryptionHelpers';
import type Setting from '@/database/models/Setting';
import type UserMetric from '@/database/models/UserMetric';

const { syncDailySteps, syncFitnessMetrics, writeUserMetricToHealthConnect } = jest.requireActual<
  typeof import('@/services/healthConnectFitness')
>('@/services/healthConnectFitness.ts');

const MINUTE = 60_000;
const T = Date.now() - 3 * 24 * 60 * MINUTE;
const RANGE = { startTime: T - 24 * 60 * MINUTE, endTime: T + 24 * 60 * MINUTE };

async function enableSync() {
  await database.write(async () => {
    for (const type of [
      CONNECT_HEALTH_DATA_SETTING_TYPE,
      READ_HEALTH_DATA_SETTING_TYPE,
      WRITE_HEALTH_DATA_SETTING_TYPE,
    ]) {
      await database.get<Setting>('settings').create((record) => {
        record.type = type;
        record.value = 'true';
        record.createdAt = Date.now();
        record.updatedAt = Date.now();
      });
    }
  });
}

async function seedMetric(input: {
  type?: string;
  value: number;
  date: number;
  externalId?: string;
  updatedAt?: number;
  createdAt?: number;
  deleted?: boolean;
}) {
  const encrypted = await encryptUserMetricFields({
    value: input.value,
    unit: input.type === 'body_fat' ? '%' : 'kg',
    date: input.date,
  });

  return database.write(() =>
    database.get<UserMetric>('user_metrics').create((record) => {
      record.type = (input.type ?? 'weight') as never;
      record.externalId = input.externalId;
      record.valueRaw = encrypted.value;
      record.unitRaw = encrypted.unit;
      record.date = input.date;
      record.timezone = 'UTC';
      record.createdAt = input.createdAt ?? input.updatedAt ?? Date.now();
      record.updatedAt = input.updatedAt ?? Date.now();
      if (input.deleted) {
        record.deletedAt = Date.now();
      }
    })
  );
}

function weightRecord(input: { id: string; kg: number; time: number; modified?: number }) {
  return {
    recordType: 'Weight',
    time: new Date(input.time).toISOString(),
    weight: { inKilograms: input.kg, inGrams: input.kg * 1000 },
    metadata: {
      id: input.id,
      lastModifiedTime: new Date(input.modified ?? input.time).toISOString(),
    },
  };
}

function bodyFatRecord(input: { id: string; percentage: number; time: number }) {
  return {
    recordType: 'BodyFat',
    time: new Date(input.time).toISOString(),
    percentage: input.percentage,
    metadata: { id: input.id, lastModifiedTime: new Date(input.time).toISOString() },
  };
}

function healthReturns(byType: Record<string, unknown[]>) {
  mockReadRecords.mockImplementation(async (type: string) => ({ records: byType[type] ?? [] }));
}

async function weightsInDatabase() {
  const rows = await database
    .get<UserMetric>('user_metrics')
    .query(Q.where('type', 'weight'))
    .fetch();

  return Promise.all(
    rows.map(async (row) => ({
      id: row.id,
      deleted: row.deletedAt != null,
      externalId: row.externalId,
      value: (await row.getDecrypted()).value,
    }))
  );
}

beforeEach(async () => {
  jest.clearAllMocks();
  await database.write(() => database.unsafeResetDatabase());
  await enableSync();
  mockInsertRecords.mockResolvedValue(['hc-written']);
  mockAggregateByDay.mockResolvedValue([]);
});

describe('active calories are never read', () => {
  it('does not ask Health Connect for active energy during a sync', async () => {
    healthReturns({});

    await syncFitnessMetrics(RANGE, { retryAttempts: 1 });

    expect(mockReadRecords).toHaveBeenCalled();
    expect(mockReadRecords).not.toHaveBeenCalledWith('ActiveCaloriesBurned', expect.anything());
  });
});

describe('importing weights from Health Connect', () => {
  it('writes a weight it has not seen', async () => {
    healthReturns({ Weight: [weightRecord({ id: 'hc-1', kg: 80, time: T })] });

    const counts = await syncFitnessMetrics(RANGE, { retryAttempts: 1 });

    expect(counts.written).toBe(1);
    expect(await weightsInDatabase()).toEqual([
      expect.objectContaining({ externalId: 'hc-1', value: 80, deleted: false }),
    ]);
  });

  it('does not bring back a weight the person deleted', async () => {
    await seedMetric({ value: 80, date: T, externalId: 'hc-1', deleted: true });
    healthReturns({ Weight: [weightRecord({ id: 'hc-1', kg: 80, time: T })] });

    const counts = await syncFitnessMetrics(RANGE, { retryAttempts: 1 });

    expect(counts.written).toBe(0);
    expect(counts.skipped).toBeGreaterThanOrEqual(1);
    const rows = await weightsInDatabase();
    expect(rows).toHaveLength(1);
    expect(rows[0].deleted).toBe(true);
  });

  it('keeps a deleted weight deleted on every later sync', async () => {
    await seedMetric({ value: 80, date: T, externalId: 'hc-1', deleted: true });
    healthReturns({ Weight: [weightRecord({ id: 'hc-1', kg: 80, time: T })] });

    await syncFitnessMetrics(RANGE, { retryAttempts: 1 });
    await syncFitnessMetrics(RANGE, { retryAttempts: 1 });

    expect(await weightsInDatabase()).toHaveLength(1);
  });

  it('does not count an already deleted row as removed from Health Connect', async () => {
    await seedMetric({ value: 80, date: T, externalId: 'gone', deleted: true, createdAt: T });
    healthReturns({ Weight: [weightRecord({ id: 'hc-2', kg: 70, time: T + 5 * MINUTE })] });

    const counts = await syncFitnessMetrics(RANGE, { retryAttempts: 1 });

    expect(counts.deleted).toBe(0);
  });

  it('keeps a value the person edited when Health Connect still holds the old one', async () => {
    await seedMetric({
      value: 81,
      date: T,
      externalId: 'hc-1',
      createdAt: T,
      updatedAt: T + 2 * MINUTE,
    });
    healthReturns({
      Weight: [weightRecord({ id: 'hc-1', kg: 80, time: T, modified: T + MINUTE })],
    });

    const counts = await syncFitnessMetrics(RANGE, { retryAttempts: 1 });

    expect(counts.updated).toBe(0);
    expect((await weightsInDatabase())[0].value).toBe(81);
  });

  it('keeps an edit when Health Connect cannot say when its record changed', async () => {
    await seedMetric({ value: 81, date: T, externalId: 'hc-1', createdAt: T, updatedAt: T });
    const record = weightRecord({ id: 'hc-1', kg: 80, time: T });
    delete (record.metadata as { lastModifiedTime?: string }).lastModifiedTime;
    healthReturns({ Weight: [record] });

    await syncFitnessMetrics(RANGE, { retryAttempts: 1 });

    expect((await weightsInDatabase())[0].value).toBe(81);
  });

  it('takes a correction made in the other app after the local copy was written', async () => {
    await seedMetric({ value: 80, date: T, externalId: 'hc-1', createdAt: T, updatedAt: T });
    healthReturns({
      Weight: [weightRecord({ id: 'hc-1', kg: 79.4, time: T, modified: T + 10 * MINUTE })],
    });

    const counts = await syncFitnessMetrics(RANGE, { retryAttempts: 1 });

    expect(counts.updated).toBe(1);
    expect((await weightsInDatabase())[0].value).toBe(79.4);
  });

  it('still removes a local copy whose Health Connect record is gone', async () => {
    await seedMetric({ value: 80, date: T, externalId: 'old', createdAt: T, updatedAt: T });
    healthReturns({ Weight: [weightRecord({ id: 'hc-2', kg: 70, time: T + 5 * MINUTE })] });

    const counts = await syncFitnessMetrics(RANGE, { retryAttempts: 1 });

    expect(counts.deleted).toBe(1);
  });
});

describe('the same weigh-in written by two apps', () => {
  it('skips a weight already logged by hand a few minutes apart', async () => {
    await seedMetric({ value: 80.05, date: T + 4 * MINUTE });
    healthReturns({ Weight: [weightRecord({ id: 'hc-1', kg: 80, time: T })] });

    const counts = await syncFitnessMetrics(RANGE, { retryAttempts: 1 });

    expect(counts.written).toBe(0);
    expect(counts.skipped).toBe(1);
    expect(await weightsInDatabase()).toHaveLength(1);
  });

  it('skips a weight whose twin was deleted in Musclog', async () => {
    await seedMetric({ value: 80, date: T + MINUTE, deleted: true });
    healthReturns({ Weight: [weightRecord({ id: 'hc-1', kg: 80, time: T })] });

    const counts = await syncFitnessMetrics(RANGE, { retryAttempts: 1 });

    expect(counts.written).toBe(0);
    expect((await weightsInDatabase()).filter((row) => !row.deleted)).toHaveLength(0);
  });

  it.each([
    ['too far in time', 80, 30 * MINUTE],
    ['too different in weight', 80.5, MINUTE],
  ])('writes a weight that is %s from the existing one', async (_label, kg, offset) => {
    await seedMetric({ value: kg, date: T + offset });
    healthReturns({ Weight: [weightRecord({ id: 'hc-1', kg: 80, time: T })] });

    const counts = await syncFitnessMetrics(RANGE, { retryAttempts: 1 });

    expect(counts.written).toBe(1);
  });

  it('matches body fat with its own tolerance and leaves other types alone', async () => {
    await seedMetric({ type: 'body_fat', value: 20.1, date: T + 2 * MINUTE });
    healthReturns({
      BodyFat: [
        bodyFatRecord({ id: 'bf-1', percentage: 20, time: T }),
        bodyFatRecord({ id: 'bf-2', percentage: 25, time: T + 40 * MINUTE }),
      ],
    });

    const counts = await syncFitnessMetrics(RANGE, { retryAttempts: 1 });

    expect(counts.written).toBe(1);
    expect(counts.skipped).toBe(1);
  });
});

describe('writeUserMetricToHealthConnect', () => {
  const params = { metricId: 'metric-1', type: 'weight', value: 80, date: T };

  it('records a hand-entered value as a manual entry, as before', async () => {
    await writeUserMetricToHealthConnect(params);

    const [[records]] = mockInsertRecords.mock.calls;
    expect(records[0].metadata).toMatchObject({
      clientRecordId: 'metric-1',
      recordingMethod: 3,
    });
    expect(records[0].metadata.device).toBeUndefined();
  });

  it('records a scale reading as automatically recorded by a scale', async () => {
    await writeUserMetricToHealthConnect({ ...params, recording: 'scale' });

    const [[records]] = mockInsertRecords.mock.calls;
    expect(records[0].metadata).toMatchObject({
      clientRecordId: 'metric-1',
      recordingMethod: 2,
      device: { type: 3 },
    });
  });

  it('skips writing when checkAvailability returns a non-AVAILABLE status enum string', async () => {
    mockCheckAvailability.mockResolvedValueOnce('NOT_INSTALLED');

    const id = await writeUserMetricToHealthConnect(params);

    expect(id).toBeUndefined();
    expect(mockInsertRecords).not.toHaveBeenCalled();
  });
});

describe('daily steps', () => {
  const day = (offset: number) => new Date(2026, 4, 10 + offset);
  const range = { startTime: day(0).getTime(), endTime: day(3).getTime() };
  const bucket = (date: string, count: number) => ({
    startTime: `${date}T00:00`,
    endTime: `${date}T23:59`,
    result: { COUNT_TOTAL: count, dataOrigins: ['phone', 'watch'] },
  });

  async function stepsInDatabase() {
    const rows = await database
      .get<UserMetric>('user_metrics')
      .query(Q.where('type', 'daily_steps'), Q.sortBy('date', Q.asc))
      .fetch();

    return Promise.all(
      rows.map(async (row) => ({ date: row.date, value: (await row.getDecrypted()).value }))
    );
  }

  it('stores the total Health Connect works out for each day, without reading raw records', async () => {
    mockAggregateByDay.mockResolvedValue([
      bucket('2026-05-10', 4200),
      bucket('2026-05-11', 0),
      bucket('2026-05-12', 9100),
    ]);

    const counts = await syncDailySteps(range);

    expect(counts).toEqual({ totalRead: 2, written: 2, updated: 0 });
    expect(await stepsInDatabase()).toEqual([
      { date: day(0).getTime(), value: 4200 },
      { date: day(2).getTime(), value: 9100 },
    ]);
    expect(mockAggregateByDay).toHaveBeenCalledWith('Steps', {
      operator: 'between',
      startTime: day(0).toISOString(),
      endTime: day(3).toISOString(),
    });
    expect(mockReadRecords).not.toHaveBeenCalled();
  });

  it('replaces a day that was stored with a higher total', async () => {
    mockAggregateByDay.mockResolvedValue([bucket('2026-05-10', 8000)]);
    await syncDailySteps(range);
    mockAggregateByDay.mockResolvedValue([bucket('2026-05-10', 4200)]);

    const counts = await syncDailySteps(range);

    expect(counts.updated).toBe(1);
    expect(await stepsInDatabase()).toEqual([{ date: day(0).getTime(), value: 4200 }]);
  });

  it('ignores aggregation buckets at or after the exclusive end of the range', async () => {
    mockAggregateByDay.mockResolvedValue([
      bucket('2026-05-10', 4200),
      bucket('2026-05-13', 9100),
      bucket('2026-05-14', 12000),
    ]);

    const counts = await syncDailySteps(range);

    expect(counts).toEqual({ totalRead: 1, written: 1, updated: 0 });
    expect(await stepsInDatabase()).toEqual([{ date: day(0).getTime(), value: 4200 }]);
  });

  it('ignores a partial first day when the request starts after midnight', async () => {
    mockAggregateByDay.mockResolvedValue([bucket('2026-05-10', 4200)]);
    const counts = await syncDailySteps({ ...range, startTime: range.startTime + 1 });

    expect(counts).toEqual({ totalRead: 0, written: 0, updated: 0 });
    expect(await stepsInDatabase()).toEqual([]);
  });

  it('serializes overlapping refreshes so a day is inserted once', async () => {
    mockAggregateByDay.mockResolvedValue([bucket('2026-05-10', 4200)]);

    await Promise.all([syncDailySteps(range), syncDailySteps(range)]);

    expect(await stepsInDatabase()).toHaveLength(1);
  });

  it('restores prepared records when a multi-day batch fails, so a retry can update', async () => {
    mockAggregateByDay.mockResolvedValue([bucket('2026-05-10', 8000)]);
    await syncDailySteps(range);

    mockAggregateByDay.mockResolvedValue([bucket('2026-05-10', 4200), bucket('2026-05-11', 9100)]);
    const batch = jest.spyOn(database, 'batch').mockRejectedValueOnce(new Error('batch failed'));
    try {
      await expect(syncDailySteps(range)).rejects.toThrow('batch failed');
      expect(await stepsInDatabase()).toEqual([{ date: day(0).getTime(), value: 8000 }]);
    } finally {
      batch.mockRestore();
    }

    const counts = await syncDailySteps(range);

    expect(counts).toEqual({ totalRead: 2, written: 1, updated: 1 });
    expect(await stepsInDatabase()).toEqual([
      { date: day(0).getTime(), value: 4200 },
      { date: day(1).getTime(), value: 9100 },
    ]);
  });
});
