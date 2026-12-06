import {
  AuthorizationStatus,
  authorizationStatusFor,
  queryQuantitySamples,
  saveQuantitySample,
} from '@kingstinct/react-native-healthkit';
import type {
  ObjectTypeIdentifier,
  QuantityTypeIdentifier,
} from '@kingstinct/react-native-healthkit/types';
import { Q } from '@nozbe/watermelondb';

import {
  CONNECT_HEALTH_DATA_SETTING_TYPE,
  READ_HEALTH_DATA_SETTING_TYPE,
  WRITE_HEALTH_DATA_SETTING_TYPE,
} from '@/constants/settings';
import { database } from '@/database';
import { encryptUserMetricFields } from '@/database/encryptionHelpers';
import Setting from '@/database/models/Setting';
import UserMetric, { type UserMetricType } from '@/database/models/UserMetric';
import { localDayStartMs } from '@/utils/calendarDate';
import { handleError } from '@/utils/handleError';
import { nutritionRules } from '@/utils/rules/nutrition';
import {
  findMatchingMetric,
  type MetricMatchKind,
  metricQueryRange,
  type MetricRow,
} from '@/utils/scales/weighInMatch';

import { RETRY_CONFIG } from './healthConnectErrors';
import {
  DataValidator,
  HealthDataTransformer,
  HeightConverter,
  MetricType,
  TimestampConverter,
} from './healthDataTransform';

export interface FitnessSyncCounts {
  totalRead: number;
  written: number;
  updated: number;
  deleted: number;
  skipped: number;
}

type TransformedMetric = {
  type: MetricType;
  value: number;
  unit: string;
  date: number;
  timezone: string;
  externalId: string | undefined;
};

async function isSettingEnabled(type: string): Promise<boolean> {
  const settings = await database
    .get<Setting>('settings')
    .query(Q.where('type', type), Q.where('deleted_at', Q.eq(null)))
    .fetch();
  return settings.length > 0 && settings[0].value === 'true';
}

async function isReadSyncEnabled(): Promise<boolean> {
  try {
    return (
      (await isSettingEnabled(CONNECT_HEALTH_DATA_SETTING_TYPE)) &&
      (await isSettingEnabled(READ_HEALTH_DATA_SETTING_TYPE))
    );
  } catch {
    return false;
  }
}

async function isWriteSyncEnabled(): Promise<boolean> {
  try {
    return (
      (await isSettingEnabled(CONNECT_HEALTH_DATA_SETTING_TYPE)) &&
      (await isSettingEnabled(WRITE_HEALTH_DATA_SETTING_TYPE))
    );
  } catch {
    return false;
  }
}

async function canReadQuantity(id: QuantityTypeIdentifier): Promise<boolean> {
  return (
    authorizationStatusFor(id as ObjectTypeIdentifier) === AuthorizationStatus.sharingAuthorized
  );
}

async function canWriteQuantity(id: QuantityTypeIdentifier): Promise<boolean> {
  return (
    authorizationStatusFor(id as ObjectTypeIdentifier) === AuthorizationStatus.sharingAuthorized
  );
}

const HK_METRICS: {
  metricType: MetricType;
  hkId: QuantityTypeIdentifier;
  queryUnit: string;
  toApp: (quantity: number) => { value: number; unit: string };
}[] = [
  {
    metricType: MetricType.HEIGHT,
    hkId: 'HKQuantityTypeIdentifierHeight',
    queryUnit: 'm',
    toApp: (q) => ({ value: HeightConverter.metersToCm(q), unit: 'cm' }),
  },
  {
    metricType: MetricType.WEIGHT,
    hkId: 'HKQuantityTypeIdentifierBodyMass',
    queryUnit: 'kg',
    toApp: (q) => ({ value: q, unit: 'kg' }),
  },
  {
    metricType: MetricType.BODY_FAT,
    hkId: 'HKQuantityTypeIdentifierBodyFatPercentage',
    queryUnit: '%',
    toApp: (q) => ({ value: q, unit: '%' }),
  },
  {
    metricType: MetricType.LEAN_BODY_MASS,
    hkId: 'HKQuantityTypeIdentifierLeanBodyMass',
    queryUnit: 'kg',
    toApp: (q) => ({ value: q, unit: 'kg' }),
  },
  {
    metricType: MetricType.ACTIVE_CALORIES,
    hkId: 'HKQuantityTypeIdentifierActiveEnergyBurned',
    queryUnit: 'kcal',
    toApp: (q) => ({ value: q, unit: 'kcal' }),
  },
  {
    metricType: MetricType.BMR,
    hkId: 'HKQuantityTypeIdentifierBasalEnergyBurned',
    queryUnit: 'kcal',
    toApp: (q) => ({ value: q, unit: 'kcal/day' }),
  },
];

export interface UserMetricWriteParams {
  metricId: string;
  type: string;
  value: number;
  date: number;
  recording?: 'scale';
}

function sampleMetadata(params: UserMetricWriteParams): Record<string, unknown> {
  if (params.recording === 'scale') {
    return { HKExternalUUID: params.metricId, HKMetadataKeyWasUserEntered: false };
  }

  return { HKExternalUUID: params.metricId };
}

export async function writeUserMetricToHealthConnect(
  params: UserMetricWriteParams
): Promise<string | undefined> {
  if (!(await isWriteSyncEnabled())) {
    return undefined;
  }

  const start = new Date(params.date);
  const end = new Date(params.date);

  try {
    if (params.type === 'weight') {
      if (!(await canWriteQuantity('HKQuantityTypeIdentifierBodyMass'))) {
        return undefined;
      }

      const s = await saveQuantitySample(
        'HKQuantityTypeIdentifierBodyMass',
        'kg',
        params.value,
        start,
        end,
        sampleMetadata(params) as any
      );
      return s?.uuid;
    }

    if (params.type === 'height') {
      if (!(await canWriteQuantity('HKQuantityTypeIdentifierHeight'))) {
        return undefined;
      }

      const s = await saveQuantitySample(
        'HKQuantityTypeIdentifierHeight',
        'm',
        HeightConverter.cmToMeters(params.value),
        start,
        end,
        sampleMetadata(params) as any
      );
      return s?.uuid;
    }

    if (params.type === 'body_fat') {
      if (!(await canWriteQuantity('HKQuantityTypeIdentifierBodyFatPercentage'))) {
        return undefined;
      }

      const s = await saveQuantitySample(
        'HKQuantityTypeIdentifierBodyFatPercentage',
        '%',
        params.value,
        start,
        end,
        sampleMetadata(params) as any
      );
      return s?.uuid;
    }

    if (params.type === 'lean_body_mass') {
      if (!(await canWriteQuantity('HKQuantityTypeIdentifierLeanBodyMass'))) {
        return undefined;
      }

      const s = await saveQuantitySample(
        'HKQuantityTypeIdentifierLeanBodyMass',
        'kg',
        params.value,
        start,
        end,
        sampleMetadata(params) as any
      );
      return s?.uuid;
    }
  } catch (e) {
    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    handleError(e, 'healthConnectFitness.ios.writeUserMetricToHealthConnect');
    console.warn('[healthConnectFitness.iOS] writeUserMetricToHealthConnect failed:', e);
  }

  return undefined;
}

export async function syncFitnessMetrics(
  timeRange: { startTime: number; endTime: number },
  options: { retryAttempts?: number; skipValidation?: boolean; reportErrors?: boolean } = {}
): Promise<FitnessSyncCounts> {
  const {
    retryAttempts = RETRY_CONFIG.maxAttempts,
    skipValidation = false,
    reportErrors = true,
  } = options;

  if (!(await isReadSyncEnabled())) {
    return { totalRead: 0, written: 0, updated: 0, deleted: 0, skipped: 0 };
  }

  const totals: FitnessSyncCounts = {
    totalRead: 0,
    written: 0,
    updated: 0,
    deleted: 0,
    skipped: 0,
  };

  for (const def of HK_METRICS) {
    try {
      if (!(await canReadQuantity(def.hkId))) {
        totals.skipped += 1;
        continue;
      }

      const counts = await syncMetricTypeWithRetry(def, timeRange, {
        retryAttempts,
        skipValidation,
      });

      totals.totalRead += counts.totalRead;
      totals.written += counts.written;
      totals.updated += counts.updated;
      totals.deleted += counts.deleted;
      totals.skipped += counts.skipped;
    } catch (err) {
      if (reportErrors) {
        // eslint-disable-next-line @typescript-eslint/no-floating-promises
        handleError(err, 'healthConnectFitness.ios.syncLoop');
      }
    }
  }

  try {
    if (await canReadQuantity('HKQuantityTypeIdentifierStepCount')) {
      const stepsCounts = await syncDailySteps(timeRange);
      totals.totalRead += stepsCounts.totalRead;
      totals.written += stepsCounts.written;
      totals.updated += stepsCounts.updated;
    }
  } catch (err) {
    if (reportErrors) {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      handleError(err, 'healthConnectFitness.ios.syncDailySteps');
    }
  }

  return totals;
}

export async function syncDailySteps(timeRange: {
  startTime: number;
  endTime: number;
}): Promise<Pick<FitnessSyncCounts, 'totalRead' | 'written' | 'updated'>> {
  const counts = { totalRead: 0, written: 0, updated: 0 };

  const samples = await queryQuantitySamples('HKQuantityTypeIdentifierStepCount', {
    limit: 0,
    unit: 'count',
    ascending: false,
    filter: {
      date: {
        startDate: new Date(timeRange.startTime),
        endDate: new Date(timeRange.endTime),
      },
    },
  });

  counts.totalRead = samples.length;

  const stepsByDay = new Map<number, number>();
  for (const sample of samples) {
    const dayMs = localDayStartMs(sample.startDate);
    stepsByDay.set(dayMs, (stepsByDay.get(dayMs) ?? 0) + sample.quantity);
  }

  if (stepsByDay.size === 0) {
    return counts;
  }

  const existingMetrics = await database
    .get<UserMetric>('user_metrics')
    .query(
      Q.where('type', MetricType.STEPS),
      Q.where('deleted_at', Q.eq(null)),
      Q.where('date', Q.gte(timeRange.startTime)),
      Q.where('date', Q.lte(timeRange.endTime))
    )
    .fetch();

  const existingByDay = new Map<number, UserMetric>();
  for (const m of existingMetrics) {
    existingByDay.set(m.date, m);
  }

  const now = Date.now();
  const timezone = TimestampConverter.getTimezone();

  await database.write(async () => {
    for (const [dayMs, totalSteps] of stepsByDay.entries()) {
      const transformed = HealthDataTransformer.transformSteps(totalSteps, dayMs);
      const encrypted = await encryptUserMetricFields({
        value: transformed.value,
        unit: transformed.unit,
        date: transformed.date,
      });

      const existing = existingByDay.get(dayMs);
      if (!existing) {
        await database.get<UserMetric>('user_metrics').create((metric) => {
          metric.type = MetricType.STEPS as UserMetricType;
          metric.valueRaw = encrypted.value;
          metric.unitRaw = encrypted.unit;
          metric.date = dayMs;
          metric.timezone = timezone;
          metric.createdAt = now;
          metric.updatedAt = now;
        });
        counts.written++;
      } else {
        const decrypted = await existing.getDecrypted();
        if (Math.abs(decrypted.value - totalSteps) > 0) {
          await existing.update((m) => {
            m.valueRaw = encrypted.value;
            m.unitRaw = encrypted.unit;
            m.updatedAt = now;
          });
          counts.updated++;
        }
      }
    }
  });

  return counts;
}

async function syncMetricTypeWithRetry(
  def: (typeof HK_METRICS)[number],
  timeRange: { startTime: number; endTime: number },
  options: { retryAttempts: number; skipValidation: boolean }
): Promise<FitnessSyncCounts> {
  let lastError: unknown = null;
  for (let attempt = 1; attempt <= options.retryAttempts; attempt++) {
    try {
      return await syncOneMetricType(def, timeRange, options.skipValidation);
    } catch (err) {
      lastError = err;
      if (attempt < options.retryAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 1000 * Math.pow(2, attempt - 1)));
      }
    }
  }

  throw lastError;
}

const CROSS_SOURCE_MATCH_KINDS: Partial<Record<MetricType, MetricMatchKind>> = {
  [MetricType.WEIGHT]: 'weight',
  [MetricType.BODY_FAT]: 'bodyFat',
};

async function findCrossSourceCandidates(
  metricType: MetricType,
  measuredAt: number
): Promise<MetricRow[]> {
  const { fromMs, toMs } = metricQueryRange(measuredAt, nutritionRules.scale);
  const rows = await database
    .get<UserMetric>('user_metrics')
    .query(
      Q.where('type', metricType as UserMetricType),
      Q.where('date', Q.gte(fromMs)),
      Q.where('date', Q.lte(toMs))
    )
    .fetch();

  return Promise.all(
    rows.map(async (row) => {
      const decrypted = await row.getDecrypted();
      return {
        id: row.id,
        measuredAt: row.date,
        value: decrypted.value,
        deleted: row.deletedAt != null,
        deletedAt: row.deletedAt ?? null,
        scaleReadingId: row.scaleReadingId ?? null,
      };
    })
  );
}

async function syncOneMetricType(
  def: (typeof HK_METRICS)[number],
  timeRange: { startTime: number; endTime: number },
  skipValidation: boolean
): Promise<FitnessSyncCounts> {
  const counts: FitnessSyncCounts = {
    totalRead: 0,
    written: 0,
    updated: 0,
    deleted: 0,
    skipped: 0,
  };

  const samples = await queryQuantitySamples(def.hkId, {
    limit: 0,
    unit: def.queryUnit,
    ascending: false,
    filter: {
      date: {
        startDate: new Date(timeRange.startTime),
        endDate: new Date(timeRange.endTime),
      },
    },
  });

  counts.totalRead = samples.length;

  const hkMap = new Map<string, TransformedMetric>();
  for (const sample of samples) {
    try {
      const { value, unit } = def.toApp(sample.quantity);
      const transformed = {
        type: def.metricType,
        value,
        unit,
        date: sample.startDate.getTime(),
        timezone: TimestampConverter.getTimezone(),
      };
      if (!skipValidation) {
        DataValidator.validateMetricValue(transformed.type, transformed.value);
        DataValidator.validateTimestamp(transformed.date);
      }

      const externalId = sample.uuid;
      hkMap.set(externalId, { ...transformed, externalId });
    } catch {
      counts.skipped++;
    }
  }

  const metricRowsInRange = await database
    .get<UserMetric>('user_metrics')
    .query(
      Q.where('type', def.metricType as UserMetricType),
      Q.where('date', Q.gte(timeRange.startTime)),
      Q.where('date', Q.lte(timeRange.endTime))
    )
    .fetch();

  const anyByExternalId = new Map<string, UserMetric>();
  const liveByExternalId = new Map<string, UserMetric>();
  for (const m of metricRowsInRange) {
    if (!m.externalId) {
      continue;
    }

    anyByExternalId.set(m.externalId, m);
    if (!m.deletedAt) {
      liveByExternalId.set(m.externalId, m);
    }
  }

  const crossSourceKind = CROSS_SOURCE_MATCH_KINDS[def.metricType];

  const HC_INDEXING_GRACE_MS = 30 * 60 * 1000;

  await database.write(async () => {
    const now = Date.now();

    for (const [externalId, record] of hkMap.entries()) {
      const known = anyByExternalId.get(externalId);
      if (known) {
        if (known.deletedAt) {
          counts.skipped++;
        }

        continue;
      }

      if (crossSourceKind) {
        const candidates = await findCrossSourceCandidates(def.metricType, record.date);
        const match = findMatchingMetric(
          { measuredAt: record.date, value: record.value },
          candidates,
          crossSourceKind,
          nutritionRules.scale
        );
        if (match) {
          counts.skipped++;
          continue;
        }
      }

      const encrypted = await encryptUserMetricFields({
        value: record.value,
        unit: record.unit,
        date: record.date,
      });
      await database.get<UserMetric>('user_metrics').create((metric) => {
        metric.type = record.type as UserMetricType;
        metric.externalId = externalId;
        metric.valueRaw = encrypted.value;
        metric.unitRaw = encrypted.unit;
        metric.date = record.date;
        metric.timezone = record.timezone;
        metric.createdAt = now;
        metric.updatedAt = now;
      });
      counts.written++;
    }

    if (samples.length > 0) {
      for (const [localExternalId, localMetric] of liveByExternalId.entries()) {
        if (!hkMap.has(localExternalId)) {
          if (now - (localMetric.createdAt ?? 0) < HC_INDEXING_GRACE_MS) {
            continue;
          }

          await localMetric.update((m) => {
            m.deletedAt = now;
            m.updatedAt = now;
          });
          counts.deleted++;
        }
      }
    }
  });

  return counts;
}
