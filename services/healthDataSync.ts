import { Q } from '@nozbe/watermelondb';

import {
  CONNECT_HEALTH_DATA_SETTING_TYPE,
  READ_HEALTH_DATA_SETTING_TYPE,
} from '@/constants/settings';
import { database } from '@/database';
import Setting from '@/database/models/Setting';
import i18n from '@/lang/lang';
import {
  localCalendarDayDateFromDayKeyMs,
  localDayClosedRangeMaxMs,
  localDayKeyPlusCalendarDaysFromNow,
  localDayStartMs,
} from '@/utils/calendarDate';
import { handleError } from '@/utils/handleError';

import { healthConnectService } from './healthConnect';
import {
  HealthConnectError,
  HealthConnectErrorCode,
  HealthConnectErrorFactory,
  isHealthPermissionError,
  RETRY_CONFIG,
} from './healthConnectErrors';
import { syncFitnessMetrics } from './healthConnectFitness';
import { syncNutritionFromHealthConnect } from './healthConnectNutrition';

export const HC_LAST_SYNC_TYPE = 'health_connect_last_sync';

export enum SyncStatus {
  IDLE = 'IDLE',
  SYNCING = 'SYNCING',
  SUCCESS = 'SUCCESS',
  ERROR = 'ERROR',
}

export interface SyncResult {
  status: SyncStatus;
  recordsRead: number;
  recordsWritten: number;
  recordsSkipped: number;
  errors: HealthConnectError[];
  startTime: number;
  endTime: number;
  duration: number;
}

export type SyncTrigger = 'background' | 'manual';

export interface SyncConfig {
  lookbackDays?: number;
  retryAttempts?: number;
  skipValidation?: boolean;
  trigger?: SyncTrigger;
}

async function upsertBooleanSetting(type: string, value: boolean): Promise<void> {
  const now = Date.now();
  const existing = await database
    .get<Setting>('settings')
    .query(Q.where('type', type), Q.where('deleted_at', Q.eq(null)))
    .fetch();

  await database.write(async () => {
    if (existing.length > 0) {
      await existing[0].update((s) => {
        s.value = value ? 'true' : 'false';
        s.updatedAt = now;
      });
    } else {
      await database.get<Setting>('settings').create((s) => {
        s.type = type as any;
        s.value = value ? 'true' : 'false';
        s.createdAt = now;
        s.updatedAt = now;
      });
    }
  });
}

class HealthDataSyncService {
  private syncInProgress = false;
  private lastSyncTime: number = 0;
  private listeners = new Set<() => void>();

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }

  async isSyncEnabled(options: { reportErrors?: boolean } = {}): Promise<boolean> {
    const { reportErrors = true } = options;
    try {
      const settings = await database
        .get<Setting>('settings')
        .query(Q.where('type', CONNECT_HEALTH_DATA_SETTING_TYPE), Q.where('deleted_at', Q.eq(null)))
        .fetch();

      return settings.length > 0 && settings[0].value === 'true';
    } catch (error) {
      if (reportErrors) {
        handleError(error, 'healthDataSync.isSyncEnabled');
      }

      return false;
    }
  }

  async enableSync(): Promise<void> {
    await upsertBooleanSetting(CONNECT_HEALTH_DATA_SETTING_TYPE, true);
    await upsertBooleanSetting(READ_HEALTH_DATA_SETTING_TYPE, true);
    this.notify();
  }

  async disableSync(): Promise<void> {
    await upsertBooleanSetting(CONNECT_HEALTH_DATA_SETTING_TYPE, false);
    this.notify();
  }

  async getLastSyncTime(): Promise<number> {
    try {
      const settings = await database
        .get<Setting>('settings')
        .query(Q.where('type', HC_LAST_SYNC_TYPE), Q.where('deleted_at', Q.eq(null)))
        .fetch();

      if (settings.length === 0 || !settings[0].value) {
        return 0;
      }

      return parseInt(settings[0].value, 10);
    } catch (error) {
      handleError(error, 'healthDataSync.getLastSyncTime');
      console.error('Error getting last sync time:', error);
      return 0;
    }
  }

  private async updateLastSyncTime(timestamp: number): Promise<void> {
    const existingSettings = await database
      .get<Setting>('settings')
      .query(Q.where('type', HC_LAST_SYNC_TYPE), Q.where('deleted_at', Q.eq(null)))
      .fetch();

    await database.write(async () => {
      if (existingSettings.length > 0) {
        await existingSettings[0].update((setting) => {
          setting.value = timestamp.toString();
          setting.updatedAt = Date.now();
        });
      } else {
        await database.get<Setting>('settings').create((setting) => {
          setting.type = HC_LAST_SYNC_TYPE;
          setting.value = timestamp.toString();
          setting.createdAt = Date.now();
          setting.updatedAt = Date.now();
        });
      }
    });
  }

  isSyncInProgress(): boolean {
    return this.syncInProgress;
  }

  async syncFromHealthPlatform(config: SyncConfig = {}): Promise<SyncResult> {
    const {
      lookbackDays = 30,
      retryAttempts = RETRY_CONFIG.maxAttempts,
      skipValidation = false,
      trigger = 'background',
    } = config;

    const startTime = Date.now();
    const result: SyncResult = {
      status: SyncStatus.SYNCING,
      recordsRead: 0,
      recordsWritten: 0,
      recordsSkipped: 0,
      errors: [],
      startTime,
      endTime: 0,
      duration: 0,
    };

    if (this.syncInProgress) {
      result.status = SyncStatus.ERROR;
      result.errors.push(HealthConnectErrorFactory.syncInProgress());
      result.endTime = Date.now();
      result.duration = result.endTime - result.startTime;
      return result;
    }

    this.syncInProgress = true;
    this.notify();

    try {
      const syncEnabled = await this.isSyncEnabled({ reportErrors: trigger === 'manual' });
      if (!syncEnabled) {
        result.status = SyncStatus.SUCCESS;
        return result;
      }

      const hasAnyPermission = await healthConnectService.hasAnyPermission();
      if (!hasAnyPermission) {
        result.status = SyncStatus.ERROR;
        result.errors.push(
          new HealthConnectError(
            HealthConnectErrorCode.INSUFFICIENT_PERMISSIONS,
            i18n.t('snackbar.healthConnect.noPermissionsGranted'),
            { retryable: false }
          )
        );

        return result;
      }

      const now = new Date();
      const startCal = localCalendarDayDateFromDayKeyMs(
        localDayKeyPlusCalendarDaysFromNow(-lookbackDays)
      );
      const timeRange = {
        startTime: localDayStartMs(startCal),
        endTime: localDayClosedRangeMaxMs(now),
      };

      try {
        const fitnessResult = await syncFitnessMetrics(timeRange, {
          retryAttempts,
          skipValidation,
          reportErrors: trigger === 'manual',
        });
        result.recordsRead += fitnessResult.totalRead;
        result.recordsWritten += fitnessResult.written + fitnessResult.updated;
        result.recordsSkipped += fitnessResult.skipped + fitnessResult.deleted;
      } catch (error) {
        const syncError =
          error instanceof HealthConnectError
            ? error
            : HealthConnectErrorFactory.unknownError(error as Error);
        result.errors.push(syncError);
        if (trigger === 'manual' && !isHealthPermissionError(syncError)) {
          handleError(syncError, 'healthDataSync.syncFitnessMetrics', {
            showSnackbar: false,
          });
        }
      }

      try {
        const nutritionResult = await syncNutritionFromHealthConnect(timeRange, {
          retryAttempts,
          reportErrors: trigger === 'manual',
        });
        result.recordsRead += nutritionResult.totalRead;
        result.recordsWritten += nutritionResult.written + nutritionResult.updated;
        result.recordsSkipped += nutritionResult.skipped + nutritionResult.deleted;
      } catch (error) {
        const syncError =
          error instanceof HealthConnectError
            ? error
            : HealthConnectErrorFactory.unknownError(error as Error);
        result.errors.push(syncError);
        if (trigger === 'manual' && !isHealthPermissionError(syncError)) {
          handleError(syncError, 'healthDataSync.syncNutrition', {
            showSnackbar: false,
          });
        }
      }

      result.status = result.errors.length === 0 ? SyncStatus.SUCCESS : SyncStatus.ERROR;
      if (result.status === SyncStatus.SUCCESS) {
        await this.updateLastSyncTime(Date.now());
      }
    } catch (error) {
      const syncError =
        error instanceof HealthConnectError
          ? error
          : HealthConnectErrorFactory.unknownError(error as Error);
      result.status = SyncStatus.ERROR;
      result.errors.push(syncError);

      if (trigger === 'manual' && !isHealthPermissionError(syncError)) {
        handleError(syncError, 'healthDataSync.syncHealthData', {
          showSnackbar: false,
        });
      }
    } finally {
      this.syncInProgress = false;
      result.endTime = Date.now();
      result.duration = result.endTime - result.startTime;
      this.notify();
    }

    return result;
  }

  syncFromHealthConnect(config: SyncConfig = {}): Promise<SyncResult> {
    return this.syncFromHealthPlatform(config);
  }
}

export const healthDataSyncService = new HealthDataSyncService();
