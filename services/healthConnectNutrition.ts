import { Q } from '@nozbe/watermelondb';
import type { RecordResult } from 'react-native-health-connect';
import { RecordingMethod } from 'react-native-health-connect';

import {
  CONNECT_HEALTH_DATA_SETTING_TYPE,
  READ_HEALTH_DATA_SETTING_TYPE,
  WRITE_HEALTH_DATA_SETTING_TYPE,
} from '@/constants/settings';
import { database } from '@/database';
import { encryptNutritionLogSnapshot } from '@/database/encryptionHelpers';
import Food from '@/database/models/Food';
import FoodFoodPortion from '@/database/models/FoodFoodPortion';
import NutritionLog, { type MealType } from '@/database/models/NutritionLog';
import Setting from '@/database/models/Setting';
import { FoodPortionService } from '@/database/services/FoodPortionService';
import { handleError } from '@/utils/handleError';
import { getTimezoneAt } from '@/utils/timezone';
import { offsetMinutesToTimezone } from '@/utils/timezoneOffset';

import { healthConnectService, HealthConnectStatus } from './healthConnect';
import { HC_SENTINEL_FOOD_NAME, HC_SENTINEL_FOOD_SOURCE } from './healthConnectConstants';
import { RETRY_CONFIG } from './healthConnectErrors';
import { TimestampConverter } from './healthDataTransform';
import { isHealthScopeEnabled } from './healthSyncScopes';
import { loadOwnershipContext, reconcileOwnedRecord } from './nutritionHealthOwnership';
import { NOT_WRITTEN, type NutritionHealthWriteResult } from './nutritionHealthTypes';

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
      (await isSettingEnabled(READ_HEALTH_DATA_SETTING_TYPE)) &&
      (await isHealthScopeEnabled('readHealthNutrition'))
    );
  } catch {
    return false;
  }
}

async function isWriteSyncEnabled(): Promise<boolean> {
  try {
    return (
      (await isSettingEnabled(CONNECT_HEALTH_DATA_SETTING_TYPE)) &&
      (await isSettingEnabled(WRITE_HEALTH_DATA_SETTING_TYPE)) &&
      (await isHealthScopeEnabled('writeHealthNutrition'))
    );
  } catch {
    return false;
  }
}

function mealTypeToHC(mealType: MealType): number {
  // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
  switch (mealType) {
    case 'breakfast':
      return 1;
    case 'lunch':
      return 2;
    case 'dinner':
      return 3;
    case 'snack':
      return 4;
    default:
      return 0;
  }
}

export interface NutritionWriteParams {
  externalId?: string;
  logId: string;
  date: number;
  mealType: MealType;
  foodName: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

export async function writeNutritionLogToHealthConnect(
  params: NutritionWriteParams
): Promise<NutritionHealthWriteResult> {
  if (!(await isWriteSyncEnabled())) {
    return NOT_WRITTEN;
  }

  const isAvailable = await healthConnectService.checkAvailability();
  if (isAvailable !== HealthConnectStatus.AVAILABLE) {
    return NOT_WRITTEN;
  }

  const hasPermission = await healthConnectService.hasPermissionForRecordType('Nutrition', 'write');
  if (!hasPermission) {
    return NOT_WRITTEN;
  }

  try {
    const startTime = TimestampConverter.unixToIso(params.date);
    const endTime = TimestampConverter.unixToIso(params.date + 1); // HC requires endTime > startTime

    const record = {
      recordType: 'Nutrition' as const,
      startTime,
      endTime,
      name: params.foodName,
      mealType: mealTypeToHC(params.mealType),
      energy: { value: params.calories, unit: 'kilocalories' as const },
      protein: { value: params.protein, unit: 'grams' as const },
      totalCarbohydrate: { value: params.carbs, unit: 'grams' as const },
      totalFat: { value: params.fat, unit: 'grams' as const },
      dietaryFiber: { value: params.fiber, unit: 'grams' as const },
      metadata: {
        clientRecordId: params.logId,
        // Health Connect only replaces a record with the same clientRecordId when the version is
        // higher, so an edited log is re-written with a monotonically increasing one.
        clientRecordVersion: Date.now(),
        dataOrigin: 'Musclog',
        recordingMethod: RecordingMethod.RECORDING_METHOD_MANUAL_ENTRY,
      },
    };

    const [externalId] = await healthConnectService.insertRecords([record]);
    return externalId ? { status: 'written', externalId } : NOT_WRITTEN;
  } catch (err) {
    handleError(err, 'healthConnectNutrition.android.writeNutritionLogToHealthConnect');
    console.warn('[healthConnectNutrition] writeNutritionLogToHealthConnect failed:', err);
    return NOT_WRITTEN;
  }
}

/**
 * Delete records Musclog wrote from Health Connect. Best effort: Health Connect only lets an
 * app delete its own records, so ids from other apps fail and are ignored. Never throws.
 */
export async function deleteNutritionLogsFromHealthConnect(externalIds: string[]): Promise<void> {
  if (externalIds.length === 0 || !(await isWriteSyncEnabled())) {
    return;
  }

  try {
    if ((await healthConnectService.checkAvailability()) !== HealthConnectStatus.AVAILABLE) {
      return;
    }

    if (!(await healthConnectService.hasPermissionForRecordType('Nutrition', 'write'))) {
      return;
    }

    await healthConnectService.deleteRecordsByUuids('Nutrition', externalIds);
  } catch (err) {
    console.warn('[healthConnectNutrition] deleteNutritionLogsFromHealthConnect failed:', err);
  }
}

export interface NutritionSyncCounts {
  totalRead: number;
  written: number;
  updated: number;
  deleted: number;
  skipped: number;
}

function mapMealType(hcMealType: number | undefined): MealType {
  // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
  switch (hcMealType) {
    case 1:
      return 'breakfast';
    case 2:
      return 'lunch';
    case 3:
      return 'dinner';
    case 4:
      return 'snack';
    default:
      return 'other';
  }
}

/**
 * Extract the UTC offset a record was logged at from a Health Connect record, as a
 * "±HH:MM" string. HC attaches it as `startZoneOffset` ({ id, totalSeconds }); we use
 * `totalSeconds` so the result is in the app's canonical offset format. This preserves
 * the wall-clock offset at logging time, so a meal logged a week ago in another zone
 * keeps its original offset after import. Returns undefined when the record carries no
 * offset (caller falls back to the device offset at the sample instant).
 */
function extractHcRecordTimezone(
  rec: RecordResult<'Nutrition'> & {
    startZoneOffset?: { totalSeconds?: number };
    endZoneOffset?: { totalSeconds?: number };
  }
): string | undefined {
  const totalSeconds: unknown =
    rec?.startZoneOffset?.totalSeconds ?? rec?.endZoneOffset?.totalSeconds;

  if (typeof totalSeconds === 'number' && Number.isFinite(totalSeconds)) {
    return offsetMinutesToTimezone(Math.round(totalSeconds / 60));
  }

  return undefined;
}

async function getOrCreateSentinelFood(): Promise<Food> {
  const existing = await database
    .get<Food>('foods')
    .query(
      Q.where('source', HC_SENTINEL_FOOD_SOURCE),
      Q.where('name', HC_SENTINEL_FOOD_NAME),
      Q.where('deleted_at', Q.eq(null)),
      Q.take(1)
    )
    .fetch();

  if (existing.length > 0) {
    return existing[0];
  }

  const now = Date.now();

  const portion =
    (await FoodPortionService.get100gPortion()) ??
    (await FoodPortionService.getOrCreatePortion('100g', 100, 'scale', 'basic', {
      kind: 'mass',
      scope: 'global',
    }));

  const food = await database.get<Food>('foods').create((f) => {
    f.name = HC_SENTINEL_FOOD_NAME;
    f.calories = 0;
    f.protein = 0;
    f.carbs = 0;
    f.fat = 0;
    f.fiber = 0;
    f.isAiGenerated = false;
    f.isFavorite = false;
    f.source = HC_SENTINEL_FOOD_SOURCE;
    f.createdAt = now;
    f.updatedAt = now;
  });

  await database.get<FoodFoodPortion>('food_food_portions').create((ffp) => {
    ffp.foodId = food.id;
    ffp.foodPortionId = portion.id;
    ffp.isDefault = true;
    ffp.createdAt = now;
    ffp.updatedAt = now;
  });

  return food;
}

export async function syncNutritionFromHealthConnect(
  timeRange: { startTime: number; endTime: number },
  options: { retryAttempts?: number; reportErrors?: boolean } = {}
): Promise<NutritionSyncCounts> {
  const { retryAttempts = RETRY_CONFIG.maxAttempts, reportErrors = true } = options;

  if (!(await isReadSyncEnabled())) {
    return { totalRead: 0, written: 0, updated: 0, deleted: 0, skipped: 0 };
  }

  const hasPermission = await healthConnectService.hasPermissionForRecordType('Nutrition', 'read');
  if (!hasPermission) {
    return { totalRead: 0, written: 0, updated: 0, deleted: 0, skipped: 0 };
  }

  let lastError: unknown = null;
  for (let attempt = 1; attempt <= retryAttempts; attempt++) {
    try {
      return await syncNutritionOnce(timeRange);
    } catch (err) {
      lastError = err;
      if (reportErrors) {
        console.warn(`[healthConnectNutrition] Attempt ${attempt}/${retryAttempts} failed:`, err);
      }

      if (attempt < retryAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 1000 * Math.pow(2, attempt - 1)));
      }
    }
  }

  throw lastError;
}

async function syncNutritionOnce(timeRange: {
  startTime: number;
  endTime: number;
}): Promise<NutritionSyncCounts> {
  const counts: NutritionSyncCounts = {
    totalRead: 0,
    written: 0,
    updated: 0,
    deleted: 0,
    skipped: 0,
  };

  // 1. Read from Health Connect (paginated – HC returns max 1000 per call)
  const timeRangeFilter = {
    operator: 'between' as const,
    startTime: TimestampConverter.unixToIso(timeRange.startTime),
    endTime: TimestampConverter.unixToIso(timeRange.endTime),
  };
  const MAX_PAGES = 100;
  const allHcRecords: RecordResult<'Nutrition'>[] = [];
  let pageToken: string | undefined;
  let pageCount = 0;
  let hcResult = await healthConnectService.readRecords('Nutrition', timeRangeFilter);

  do {
    allHcRecords.push(...(hcResult.records ?? []));
    pageToken = hcResult.pageToken;
    pageCount++;
    if (pageToken && pageCount < MAX_PAGES) {
      hcResult = await healthConnectService.readRecords('Nutrition', timeRangeFilter, {
        pageToken,
      });
    }
  } while (pageToken && pageCount < MAX_PAGES);

  counts.totalRead = allHcRecords.length;

  type HCNutritionEntry = {
    externalId: string;
    date: number;
    mealType: MealType;
    foodName: string;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
    timezone: string;
    originLogId?: string;
  };

  const hcMap = new Map<string, HCNutritionEntry>();
  for (const rec of allHcRecords) {
    const externalId: string | undefined = rec.metadata?.id;
    if (!externalId) {
      counts.skipped++;
      continue;
    }

    hcMap.set(externalId, {
      externalId,
      date: new Date(rec.startTime).getTime(),
      mealType: mapMealType(rec.mealType),
      foodName: rec.name ?? HC_SENTINEL_FOOD_NAME,
      calories: Math.max(0, rec.energy?.inKilocalories ?? 0),
      protein: Math.max(0, rec.protein?.inGrams ?? 0),
      carbs: Math.max(0, rec.totalCarbohydrate?.inGrams ?? 0),
      fat: Math.max(0, rec.totalFat?.inGrams ?? 0),
      fiber: Math.max(0, rec.dietaryFiber?.inGrams ?? 0),
      timezone: extractHcRecordTimezone(rec) ?? getTimezoneAt(new Date(rec.startTime)),
      originLogId: rec.metadata?.clientRecordId,
    });
  }

  const localLogs = await database
    .get<NutritionLog>('nutrition_logs')
    .query(
      Q.where('external_id', Q.notEq(null)),
      Q.where('deleted_at', Q.eq(null)),
      Q.where('date', Q.gte(timeRange.startTime)),
      Q.where('date', Q.lte(timeRange.endTime))
    )
    .fetch();

  const ownership = await loadOwnershipContext(
    [...hcMap.values()].flatMap((entry) => (entry.originLogId ? [entry.originLogId] : [])),
    [...hcMap.keys()],
    localLogs
  );
  const orphanedOwnRecordIds: string[] = [];

  const localByExternalId = new Map<string, NutritionLog>();
  for (const log of localLogs) {
    if (log.externalId) {
      localByExternalId.set(log.externalId, log);
    }
  }

  const HC_INDEXING_GRACE_MS = 30 * 60 * 1000;

  await database.write(async () => {
    const now = Date.now();
    const sentinelFood = await getOrCreateSentinelFood();

    for (const [externalId, entry] of hcMap.entries()) {
      const disposition = await reconcileOwnedRecord(externalId, entry.originLogId, ownership);
      if (disposition !== 'foreign') {
        if (disposition === 'orphan') {
          orphanedOwnRecordIds.push(externalId);
        }

        counts.skipped++;
        continue;
      }

      const existing = localByExternalId.get(externalId);

      if (!existing) {
        const encrypted = await encryptNutritionLogSnapshot({
          loggedFoodName: entry.foodName,
          loggedCalories: entry.calories,
          loggedProtein: entry.protein,
          loggedCarbs: entry.carbs,
          loggedFat: entry.fat,
          loggedFiber: entry.fiber,
        });

        await database.get<NutritionLog>('nutrition_logs').create((log) => {
          log.foodId = sentinelFood.id;
          log.externalId = externalId;
          log.date = entry.date;
          log.type = entry.mealType;
          log.amount = 100;
          log.loggedFoodNameRaw = encrypted.loggedFoodName;
          log.loggedCaloriesRaw = encrypted.loggedCalories;
          log.loggedProteinRaw = encrypted.loggedProtein;
          log.loggedCarbsRaw = encrypted.loggedCarbs;
          log.loggedFatRaw = encrypted.loggedFat;
          log.loggedFiberRaw = encrypted.loggedFiber;
          log.loggedMicrosRaw = encrypted.loggedMicrosJson;
          log.timezone = entry.timezone;
          log.createdAt = now;
          log.updatedAt = now;
        });
        counts.written++;
      } else {
        const snapshot = await existing.getDecryptedSnapshot();
        const changed =
          Math.abs((snapshot.loggedCalories ?? 0) - entry.calories) > 0.01 ||
          Math.abs((snapshot.loggedProtein ?? 0) - entry.protein) > 0.01 ||
          Math.abs((snapshot.loggedCarbs ?? 0) - entry.carbs) > 0.01 ||
          Math.abs((snapshot.loggedFat ?? 0) - entry.fat) > 0.01 ||
          Math.abs((snapshot.loggedFiber ?? 0) - entry.fiber) > 0.01 ||
          existing.type !== entry.mealType ||
          existing.date !== entry.date ||
          existing.amount !== 100;

        if (changed) {
          const encrypted = await encryptNutritionLogSnapshot({
            loggedFoodName: entry.foodName,
            loggedCalories: entry.calories,
            loggedProtein: entry.protein,
            loggedCarbs: entry.carbs,
            loggedFat: entry.fat,
            loggedFiber: entry.fiber,
          });

          await existing.update((log) => {
            log.date = entry.date;
            log.type = entry.mealType;
            log.amount = 100;
            log.loggedFoodNameRaw = encrypted.loggedFoodName;
            log.loggedCaloriesRaw = encrypted.loggedCalories;
            log.loggedProteinRaw = encrypted.loggedProtein;
            log.loggedCarbsRaw = encrypted.loggedCarbs;
            log.loggedFatRaw = encrypted.loggedFat;
            log.loggedFiberRaw = encrypted.loggedFiber;
            log.loggedMicrosRaw = encrypted.loggedMicrosJson;
            log.timezone = entry.timezone;
            log.updatedAt = now;
          });
          counts.updated++;
        }
      }
    }

    // Soft-delete local HC-sourced logs no longer present in HC.
    // Two guards before deleting:
    //  1. HC must have returned at least one record — an empty response is suspicious
    //     (permissions revoked mid-sync, transient HC error) and should not wipe local data.
    //  2. Grace period — records created recently may not be indexed by HC yet.
    if (allHcRecords.length > 0) {
      for (const [localExternalId, localLog] of localByExternalId.entries()) {
        if (ownership.ownedLogIds.has(localLog.id)) {
          continue;
        }

        if (!hcMap.has(localExternalId)) {
          if (now - (localLog.createdAt ?? 0) < HC_INDEXING_GRACE_MS) {
            continue;
          }

          await localLog.update((log) => {
            log.deletedAt = now;
            log.updatedAt = now;
          });
          counts.deleted++;
        }
      }
    }
  });

  await deleteNutritionLogsFromHealthConnect(orphanedOwnRecordIds);

  return counts;
}
