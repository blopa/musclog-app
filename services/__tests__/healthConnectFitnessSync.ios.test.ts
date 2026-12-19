const mockAuthorization = jest.fn();
const mockQuerySamples = jest.fn();
const mockSaveQuantity = jest.fn();
const mockStatistics = jest.fn();

jest.mock('@kingstinct/react-native-healthkit', () => ({
  AuthorizationStatus: { sharingAuthorized: 2 },
  authorizationStatusFor: (...args: unknown[]) => mockAuthorization(...args),
  queryQuantitySamples: (...args: unknown[]) => mockQuerySamples(...args),
  saveQuantitySample: (...args: unknown[]) => mockSaveQuantity(...args),
  queryStatisticsCollectionForQuantity: (...args: unknown[]) => mockStatistics(...args),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

import '@/database/services/__tests__/cycleTestSetup';

import { database } from '@/database/database-instance';
import { encryptUserMetricFields } from '@/database/encryptionHelpers';
import Setting from '@/database/models/Setting';
import type UserMetric from '@/database/models/UserMetric';
import type { UserMetricType } from '@/database/models/UserMetric';
import {
  CONNECT_HEALTH_DATA_SETTING_TYPE,
  READ_HEALTH_DATA_SETTING_TYPE,
  WRITE_HEALTH_DATA_SETTING_TYPE,
} from '@/constants/settings';

import {
  syncDailySteps,
  syncFitnessMetrics,
  writeUserMetricToHealthConnect,
} from '../healthConnectFitness.ios';

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.now();
const SAMPLE_AT = NOW - 2 * DAY;
const RANGE = { startTime: NOW - 7 * DAY, endTime: NOW };
const BODY_MASS = 'HKQuantityTypeIdentifierBodyMass';
const BODY_FAT = 'HKQuantityTypeIdentifierBodyFatPercentage';

type Sample = { uuid: string; quantity: number; startDate: Date };

let weightSamples: Sample[] = [];
let bodyFatSamples: Sample[] = [];

function sample(uuid: string, quantity: number, startDate = SAMPLE_AT): Sample {
  return { uuid, quantity, startDate: new Date(startDate) };
}

async function seedSettings() {
  const types = [
    CONNECT_HEALTH_DATA_SETTING_TYPE,
    READ_HEALTH_DATA_SETTING_TYPE,
    WRITE_HEALTH_DATA_SETTING_TYPE,
  ];
  await database.write(async () => {
    for (const type of types) {
      await database.get<Setting>('settings').create((rec) => {
        rec.type = type as Setting['type'];
        rec.value = 'true';
        rec.createdAt = NOW;
        rec.updatedAt = NOW;
      });
    }
  });
}

async function seedMetric(options: {
  type: UserMetricType;
  value: number;
  unit: string;
  date: number;
  externalId?: string;
  deleted?: boolean;
  createdAt?: number;
}) {
  const encrypted = await encryptUserMetricFields({
    value: options.value,
    unit: options.unit,
    date: options.date,
  });
  await database.write(async () => {
    await database.get<UserMetric>('user_metrics').create((rec) => {
      rec.type = options.type;
      rec.externalId = options.externalId;
      rec.valueRaw = encrypted.value;
      rec.unitRaw = encrypted.unit;
      rec.date = options.date;
      rec.timezone = 'UTC';
      rec.createdAt = options.createdAt ?? NOW - 3 * DAY;
      rec.updatedAt = options.createdAt ?? NOW - 3 * DAY;
      rec.deletedAt = options.deleted ? NOW - DAY : undefined;
    });
  });
}

async function allMetrics(type: string) {
  return database
    .get<UserMetric>('user_metrics')
    .query()
    .fetch()
    .then((rows) => rows.filter((row) => row.type === type));
}

beforeEach(async () => {
  weightSamples = [];
  bodyFatSamples = [];
  mockAuthorization.mockReturnValue(2);
  mockQuerySamples.mockImplementation(async (id: string) => {
    if (id === BODY_MASS) {
      return weightSamples;
    }
    if (id === BODY_FAT) {
      return bodyFatSamples;
    }
    return [];
  });
  mockSaveQuantity.mockResolvedValue({ uuid: 'written-uuid' });
  mockStatistics.mockResolvedValue([]);
  await database.write(() => database.unsafeResetDatabase());
  await seedSettings();
});

describe('iOS metric sync: active energy is never read', () => {
  it('does not query HealthKit for active energy burned during a sync', async () => {
    await syncFitnessMetrics(RANGE, { retryAttempts: 1 });

    expect(mockQuerySamples).toHaveBeenCalled();
    expect(mockQuerySamples).not.toHaveBeenCalledWith(
      'HKQuantityTypeIdentifierActiveEnergyBurned',
      expect.anything()
    );
  });

  it('still reads HealthKit metrics when authorizationStatusFor reports notDetermined for reads', async () => {
    mockAuthorization.mockReturnValue(0);
    weightSamples = [sample('read-with-unknown-status', 78.5)];

    const counts = await syncFitnessMetrics(RANGE, { retryAttempts: 1 });

    expect(counts.written).toBe(1);
    const rows = await allMetrics('weight');
    expect(rows).toHaveLength(1);
    expect((await rows[0].getDecrypted()).value).toBe(78.5);
  });
});

describe('iOS metric sync: deleted and edited rows', () => {
  it('does not re-import a sample whose uuid matches a deleted local row', async () => {
    await seedMetric({
      type: 'weight' as UserMetricType,
      value: 80,
      unit: 'kg',
      date: SAMPLE_AT,
      externalId: 'deleted-uuid',
      deleted: true,
    });
    weightSamples = [sample('deleted-uuid', 80)];

    const counts = await syncFitnessMetrics(RANGE, { retryAttempts: 1 });

    expect(counts.written).toBe(0);
    expect(counts.skipped).toBeGreaterThanOrEqual(1);
    const rows = await allMetrics('weight');
    expect(rows).toHaveLength(1);
    expect(rows[0].deletedAt).toBeTruthy();
  });

  it('never overwrites the value of a live local row with the same uuid', async () => {
    await seedMetric({
      type: 'weight' as UserMetricType,
      value: 80,
      unit: 'kg',
      date: SAMPLE_AT,
      externalId: 'live-uuid',
    });
    weightSamples = [sample('live-uuid', 82)];

    const counts = await syncFitnessMetrics(RANGE, { retryAttempts: 1 });

    expect(counts.updated).toBe(0);
    const rows = await allMetrics('weight');
    expect(rows).toHaveLength(1);
    expect((await rows[0].getDecrypted()).value).toBe(80);
  });
});

describe('iOS metric sync: cross-source match before insert', () => {
  it('skips a weight sample that matches an existing weigh-in from another source', async () => {
    await seedMetric({
      type: 'weight' as UserMetricType,
      value: 81.4,
      unit: 'kg',
      date: SAMPLE_AT + 10_000,
    });
    weightSamples = [sample('scale-uuid', 81.4)];

    const counts = await syncFitnessMetrics(RANGE, { retryAttempts: 1 });

    expect(counts.written).toBe(0);
    expect(counts.skipped).toBeGreaterThanOrEqual(1);
    expect(await allMetrics('weight')).toHaveLength(1);
  });

  it('still inserts a weight sample that differs from the nearby weigh-in', async () => {
    await seedMetric({
      type: 'weight' as UserMetricType,
      value: 85,
      unit: 'kg',
      date: SAMPLE_AT + 10_000,
    });
    weightSamples = [sample('scale-uuid', 81.4)];

    const counts = await syncFitnessMetrics(RANGE, { retryAttempts: 1 });

    expect(counts.written).toBe(1);
    expect(await allMetrics('weight')).toHaveLength(2);
  });

  it('skips a body fat sample that matches a deleted body fat row', async () => {
    await seedMetric({
      type: 'body_fat' as UserMetricType,
      value: 17.2,
      unit: '%',
      date: SAMPLE_AT,
      deleted: true,
    });
    bodyFatSamples = [sample('fat-uuid', 17.2)];

    const counts = await syncFitnessMetrics(RANGE, { retryAttempts: 1 });

    expect(counts.written).toBe(0);
    expect(await allMetrics('body_fat')).toHaveLength(1);
  });
});

describe('iOS metric sync: body fat is a fraction in HealthKit', () => {
  it('imports the fraction HealthKit stores as a percentage', async () => {
    bodyFatSamples = [sample('scale-fat', 0.2)];

    await syncFitnessMetrics(RANGE, { retryAttempts: 1 });

    const rows = await allMetrics('body_fat');
    expect(rows).toHaveLength(1);
    expect((await rows[0].getDecrypted()).value).toBe(20);
  });

  it('keeps a row saved with the same sample uuid through a later sync', async () => {
    await seedMetric({
      type: 'body_fat' as UserMetricType,
      value: 20,
      unit: '%',
      date: SAMPLE_AT,
      externalId: 'scale-fat',
    });
    bodyFatSamples = [sample('scale-fat', 0.2)];

    await syncFitnessMetrics(RANGE, { retryAttempts: 1 });

    const [row] = await allMetrics('body_fat');
    expect(row.deletedAt).toBeFalsy();
  });

  it('keeps a row whose sample an earlier version wrote as a whole percentage', async () => {
    await seedMetric({
      type: 'body_fat' as UserMetricType,
      value: 18,
      unit: '%',
      date: SAMPLE_AT,
      externalId: 'old-write',
    });
    bodyFatSamples = [sample('old-write', 18)];

    await syncFitnessMetrics(RANGE, { retryAttempts: 1 });

    const [row] = await allMetrics('body_fat');
    expect(row.deletedAt).toBeFalsy();
    expect((await row.getDecrypted()).value).toBe(18);
  });

  it('writes a percentage as a fraction', async () => {
    await writeUserMetricToHealthConnect({
      metricId: 'metric-3',
      type: 'body_fat',
      value: 20,
      date: SAMPLE_AT,
    });

    expect(mockSaveQuantity).toHaveBeenCalledWith(
      BODY_FAT,
      '%',
      0.2,
      expect.any(Date),
      expect.any(Date),
      { HKExternalUUID: 'metric-3' }
    );
  });
});

describe('writeUserMetricToHealthConnect recording marker', () => {
  it('marks a scale recording as not entered by the user', async () => {
    await writeUserMetricToHealthConnect({
      metricId: 'metric-1',
      type: 'weight',
      value: 81.4,
      date: SAMPLE_AT,
      recording: 'scale',
    });

    expect(mockSaveQuantity).toHaveBeenCalledWith(
      BODY_MASS,
      'kg',
      81.4,
      expect.any(Date),
      expect.any(Date),
      { HKExternalUUID: 'metric-1', HKMetadataKeyWasUserEntered: false }
    );
  });

  it('keeps the metadata unchanged for a manual entry', async () => {
    await writeUserMetricToHealthConnect({
      metricId: 'metric-2',
      type: 'weight',
      value: 80,
      date: SAMPLE_AT,
    });

    expect(mockSaveQuantity).toHaveBeenCalledWith(
      BODY_MASS,
      'kg',
      80,
      expect.any(Date),
      expect.any(Date),
      { HKExternalUUID: 'metric-2' }
    );
  });
});

describe('iOS daily steps', () => {
  const day = (offset: number) => new Date(2026, 4, 10 + offset);
  const range = { startTime: day(0).getTime(), endTime: day(3).getTime() };
  const total = (date: Date, quantity?: number) => ({
    startDate: date,
    sumQuantity: quantity === undefined ? undefined : { unit: 'count', quantity },
  });

  it('stores the total HealthKit works out for each day, without reading raw samples', async () => {
    mockStatistics.mockResolvedValue([
      total(day(-1), 700),
      total(day(0), 4200.4),
      total(day(1)),
      total(day(2), 9100),
    ]);

    const counts = await syncDailySteps(range);

    expect(counts).toEqual({ totalRead: 2, written: 2, updated: 0 });
    const rows = await allMetrics('daily_steps');
    const stored = await Promise.all(
      rows.map(async (row) => ({ date: row.date, value: (await row.getDecrypted()).value }))
    );
    expect(stored.sort((a, b) => a.date - b.date)).toEqual([
      { date: day(0).getTime(), value: 4200 },
      { date: day(2).getTime(), value: 9100 },
    ]);
    expect(mockStatistics).toHaveBeenCalledWith(
      'HKQuantityTypeIdentifierStepCount',
      ['cumulativeSum'],
      day(0),
      { day: 1 },
      { unit: 'count', filter: { date: { startDate: day(0), endDate: day(3) } } }
    );
    expect(mockQuerySamples).not.toHaveBeenCalled();
  });

  it('ignores statistics buckets outside the requested half-open range', async () => {
    mockStatistics.mockResolvedValue([
      total(day(0), 4200),
      total(day(3), 9100),
      total(day(4), 12000),
    ]);

    const counts = await syncDailySteps(range);

    expect(counts).toEqual({ totalRead: 1, written: 1, updated: 0 });
    expect((await allMetrics('daily_steps')).map((row) => row.date)).toEqual([day(0).getTime()]);
  });

  it('uses local midnight as the day key even for a later HealthKit timestamp', async () => {
    mockStatistics.mockResolvedValue([total(new Date(2026, 4, 10, 1), 4200)]);
    await syncDailySteps(range);

    expect((await allMetrics('daily_steps')).map((row) => row.date)).toEqual([range.startTime]);
  });

  it('serializes overlapping refreshes so a day is inserted once', async () => {
    mockStatistics.mockResolvedValue([total(day(0), 4200)]);

    await Promise.all([syncDailySteps(range), syncDailySteps(range)]);

    expect(await allMetrics('daily_steps')).toHaveLength(1);
  });
});
