import { Q } from '@nozbe/watermelondb';
import type { RecordResult, RecordType } from 'react-native-health-connect';
import { DeviceType, RecordingMethod } from 'react-native-health-connect';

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

import { healthConnectService } from './healthConnect';
import { RETRY_CONFIG } from './healthConnectErrors';
import {
  DataValidator,
  HC_TO_APP_METRIC_MAP,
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

type ImportedMetric = TransformedMetric & { lastModifiedMs: number | null };

const TWIN_KIND_BY_TYPE: Partial<Record<string, MetricMatchKind>> = {
  [MetricType.WEIGHT]: 'weight',
  [MetricType.BODY_FAT]: 'bodyFat',
};

async function hasTwinFromAnotherSource(record: TransformedMetric): Promise<boolean> {
  const kind = TWIN_KIND_BY_TYPE[record.type];
  if (!kind) {
    return false;
  }

  const { fromMs, toMs } = metricQueryRange(record.date, nutritionRules.scale);
  const rows = await database
    .get<UserMetric>('user_metrics')
    .query(
      Q.where('type', record.type as string),
      Q.where('date', Q.gte(fromMs)),
      Q.where('date', Q.lte(toMs))
    )
    .fetch();

  const candidates: MetricRow[] = await Promise.all(
    rows.map(async (row) => {
      const { value } = await row.getDecrypted();

      return {
        id: row.id,
        measuredAt: row.date,
        value,
        deleted: row.deletedAt != null,
        deletedAt: row.deletedAt ?? null,
        scaleReadingId: row.scaleReadingId ?? null,
      };
    })
  );

  return (
    findMatchingMetric(
      { measuredAt: record.date, value: record.value },
      candidates,
      kind,
      nutritionRules.scale
    ) !== null
  );
}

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

const METRIC_TYPE_TO_HC: Partial<Record<string, RecordType>> = {
  weight: 'Weight',
  height: 'Height',
  body_fat: 'BodyFat',
  lean_body_mass: 'LeanBodyMass',
};

export interface UserMetricWriteParams {
  metricId: string;
  type: string;
  value: number;
  date: number;
  recording?: 'scale';
}

export async function writeUserMetricToHealthConnect(
  params: UserMetricWriteParams
): Promise<string | undefined> {
  const hcType = METRIC_TYPE_TO_HC[params.type];
  if (!hcType) {
    return undefined;
  }

  if (!(await isWriteSyncEnabled())) {
    return undefined;
  }

  const isAvailable = await healthConnectService.checkAvailability();
  if (!isAvailable) {
    return undefined;
  }

  const hasPermission = await healthConnectService.hasPermissionForRecordType(hcType, 'write');
  if (!hasPermission) {
    return undefined;
  }

  try {
    const time = TimestampConverter.unixToIso(params.date);
    const metadata =
      params.recording === 'scale'
        ? {
            clientRecordId: params.metricId,
            dataOrigin: 'Musclog',
            recordingMethod: RecordingMethod.RECORDING_METHOD_AUTOMATICALLY_RECORDED,
            device: { type: DeviceType.TYPE_SCALE },
          }
        : {
            clientRecordId: params.metricId,
            dataOrigin: 'Musclog',
            recordingMethod: RecordingMethod.RECORDING_METHOD_MANUAL_ENTRY,
          };

    let record: any;

    // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
    switch (hcType) {
      case 'Weight':
        record = {
          recordType: 'Weight' as const,
          weight: { value: params.value, unit: 'kilograms' as const },
          time,
          metadata,
        };
        break;
      case 'Height':
        record = {
          recordType: 'Height' as const,
          height: { value: HeightConverter.cmToMeters(params.value), unit: 'meters' as const },
          time,
          metadata,
        };
        break;
      case 'BodyFat':
        record = {
          recordType: 'BodyFat' as const,
          percentage: params.value,
          time,
          metadata,
        };
        break;
      case 'LeanBodyMass':
        record = {
          recordType: 'LeanBodyMass' as const,
          mass: { value: params.value, unit: 'kilograms' as const },
          time,
          metadata,
        };
        break;
      default:
        return undefined;
    }

    const ids = await healthConnectService.insertRecords([record]);
    return ids[0];
  } catch (err) {
    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    handleError(err, 'healthConnectFitness.android.writeUserMetricToHealthConnect');
    console.warn('[healthConnectFitness] writeUserMetricToHealthConnect failed:', err);
    return undefined;
  }
}

const FITNESS_METRIC_TYPES: {
  hcType: RecordType;
  transformer: (record: any) => Omit<TransformedMetric, 'externalId'>;
}[] = [
  { hcType: 'Height', transformer: HealthDataTransformer.transformHeight },
  { hcType: 'Weight', transformer: HealthDataTransformer.transformWeight },
  { hcType: 'BodyFat', transformer: HealthDataTransformer.transformBodyFat },
  { hcType: 'LeanBodyMass', transformer: HealthDataTransformer.transformLeanBodyMass },
  { hcType: 'TotalCaloriesBurned', transformer: HealthDataTransformer.transformTotalCalories },
  { hcType: 'ActiveCaloriesBurned', transformer: HealthDataTransformer.transformActiveCalories },
  { hcType: 'BasalMetabolicRate', transformer: HealthDataTransformer.transformBMR },
];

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

  for (const { hcType, transformer } of FITNESS_METRIC_TYPES) {
    try {
      const hasPermission = await healthConnectService.hasPermissionForRecordType(hcType, 'read');
      if (!hasPermission) {
        totals.skipped += 1;
        continue;
      }

      const counts = await syncMetricTypeWithRetry(hcType, transformer, timeRange, {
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
        handleError(err, 'healthConnectFitness.android.syncLoop');
      }
    }
  }

  try {
    const hasStepsPermission = await healthConnectService.hasPermissionForRecordType(
      'Steps',
      'read'
    );

    if (hasStepsPermission) {
      const stepsCounts = await syncDailySteps(timeRange);
      totals.totalRead += stepsCounts.totalRead;
      totals.written += stepsCounts.written;
      totals.updated += stepsCounts.updated;
    }
  } catch (err) {
    if (reportErrors) {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      handleError(err, 'healthConnectFitness.android.syncDailySteps');
    }
  }

  return totals;
}

export async function syncDailySteps(timeRange: {
  startTime: number;
  endTime: number;
}): Promise<Pick<FitnessSyncCounts, 'totalRead' | 'written' | 'updated'>> {
  const counts = { totalRead: 0, written: 0, updated: 0 };

  const stepsTimeRangeFilter = {
    operator: 'between' as const,
    startTime: TimestampConverter.unixToIso(timeRange.startTime),
    endTime: TimestampConverter.unixToIso(timeRange.endTime),
  };
  const STEPS_MAX_PAGES = 100;
  const allHcRecords: RecordResult<'Steps'>[] = [];
  let stepsPageToken: string | undefined;
  let stepsPageCount = 0;
  let stepsResult = await healthConnectService.readRecords('Steps', stepsTimeRangeFilter);

  do {
    allHcRecords.push(...(stepsResult.records ?? []));
    stepsPageToken = stepsResult.pageToken;
    stepsPageCount++;
    if (stepsPageToken && stepsPageCount < STEPS_MAX_PAGES) {
      stepsResult = await healthConnectService.readRecords('Steps', stepsTimeRangeFilter, {
        pageToken: stepsPageToken,
      });
    }
  } while (stepsPageToken && stepsPageCount < STEPS_MAX_PAGES);

  const hcRecords = allHcRecords;
  counts.totalRead = hcRecords.length;

  const stepsByDay = new Map<number, number>();
  for (const record of hcRecords) {
    try {
      const ts = TimestampConverter.isoToUnix(record.startTime);
      const dayMs = localDayStartMs(new Date(ts));
      stepsByDay.set(dayMs, (stepsByDay.get(dayMs) ?? 0) + (record.count ?? 0));
    } catch {}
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
  hcType: RecordType,
  transformer: (record: any) => Omit<TransformedMetric, 'externalId'>,
  timeRange: { startTime: number; endTime: number },
  options: { retryAttempts: number; skipValidation: boolean }
): Promise<FitnessSyncCounts> {
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= options.retryAttempts; attempt++) {
    try {
      return await syncOneMetricType(hcType, transformer, timeRange, options.skipValidation);
    } catch (err) {
      lastError = err;
      console.warn(
        `[healthConnectFitness] Attempt ${attempt}/${options.retryAttempts} failed for ${hcType}:`,
        err
      );
      if (attempt < options.retryAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 1000 * Math.pow(2, attempt - 1)));
      }
    }
  }

  throw lastError;
}

async function syncOneMetricType(
  hcType: RecordType,
  transformer: (record: any) => Omit<TransformedMetric, 'externalId'>,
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

  const timeRangeFilter = {
    operator: 'between' as const,
    startTime: TimestampConverter.unixToIso(timeRange.startTime),
    endTime: TimestampConverter.unixToIso(timeRange.endTime),
  };
  const MAX_PAGES = 100;
  const allHcRecords: RecordResult<RecordType>[] = [];
  let pageToken: string | undefined;
  let pageCount = 0;
  let hcResult = await healthConnectService.readRecords(hcType, timeRangeFilter);

  do {
    allHcRecords.push(...(hcResult.records ?? []));
    pageToken = hcResult.pageToken;
    pageCount++;
    if (pageToken && pageCount < MAX_PAGES) {
      hcResult = await healthConnectService.readRecords(hcType, timeRangeFilter, { pageToken });
    }
  } while (pageToken && pageCount < MAX_PAGES);

  counts.totalRead = allHcRecords.length;

  const hcMap = new Map<string, ImportedMetric>();
  for (const hcRecord of allHcRecords) {
    try {
      const transformed = transformer(hcRecord);
      if (!skipValidation) {
        DataValidator.validateMetricValue(transformed.type, transformed.value);
        DataValidator.validateTimestamp(transformed.date);
      }

      const externalId: string | undefined = hcRecord.metadata?.id;
      if (!externalId) {
        counts.skipped++;
        continue;
      }

      const lastModified = Date.parse(hcRecord.metadata?.lastModifiedTime ?? '');
      hcMap.set(externalId, {
        ...transformed,
        externalId,
        lastModifiedMs: Number.isFinite(lastModified) ? lastModified : null,
      });
    } catch {
      counts.skipped++;
    }
  }

  const expectedMetricType = HC_TO_APP_METRIC_MAP[hcType as string];
  if (!expectedMetricType) {
    return counts;
  }

  const localMetrics = await database
    .get<UserMetric>('user_metrics')
    .query(
      Q.where('type', expectedMetricType as string),
      Q.where('external_id', Q.notEq(null)),
      Q.where('date', Q.gte(timeRange.startTime)),
      Q.where('date', Q.lte(timeRange.endTime))
    )
    .fetch();

  const localByExternalId = new Map<string, UserMetric>();
  for (const m of localMetrics) {
    if (m.externalId) {
      localByExternalId.set(m.externalId, m);
    }
  }

  const HC_INDEXING_GRACE_MS = 30 * 60 * 1000; // 30 min — newly-written records may not be indexed yet

  const twinned = new Set<string>();
  for (const [externalId, record] of hcMap.entries()) {
    if (!localByExternalId.has(externalId) && (await hasTwinFromAnotherSource(record))) {
      twinned.add(externalId);
    }
  }

  const now = Date.now();
  await database.write(async () => {
    for (const [externalId, record] of hcMap.entries()) {
      const existing = localByExternalId.get(externalId);

      if (existing?.deletedAt != null || twinned.has(externalId)) {
        counts.skipped++;
        continue;
      }

      if (!existing) {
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
      } else {
        const changedAtSource =
          record.lastModifiedMs !== null && record.lastModifiedMs > existing.updatedAt;
        const decrypted = await existing.getDecrypted();
        if (changedAtSource && Math.abs(decrypted.value - record.value) > 0.0001) {
          const encrypted = await encryptUserMetricFields({
            value: record.value,
            unit: record.unit,
            date: record.date,
          });
          await existing.update((m) => {
            m.valueRaw = encrypted.value;
            m.unitRaw = encrypted.unit;
            m.date = record.date;
            m.timezone = record.timezone;
            m.updatedAt = now;
          });
          counts.updated++;
        }
      }
    }

    // Soft-delete local HC-sourced metrics no longer present in HC.
    // Two guards before deleting:
    //  1. HC must have returned at least one record — an empty response is suspicious
    //     (permissions revoked mid-sync, transient HC error) and should not wipe local data.
    //  2. Grace period — records created recently may not be indexed by HC yet.
    if (allHcRecords.length > 0) {
      for (const [localExternalId, localMetric] of localByExternalId.entries()) {
        if (!hcMap.has(localExternalId) && localMetric.deletedAt == null) {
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
