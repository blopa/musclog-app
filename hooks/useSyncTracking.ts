import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';

import { isStaticExport } from '@/constants/platform';
import { useSnackbar } from '@/context/SnackbarContext';
import {
  HealthConnectError,
  HealthConnectErrorFactory,
  isHealthPermissionError,
} from '@/services/healthConnectErrors';
import {
  healthDataSyncService,
  SyncResult,
  SyncStatus,
  type SyncTrigger,
} from '@/services/healthDataSync';

export interface UseSyncTrackingResult {
  isSyncing: boolean;
  isSyncEnabled: boolean;
  lastSyncTime: number;
  lastSyncResult: SyncResult | null;

  syncNow: (config?: { lookbackDays?: number }) => Promise<SyncResult>;
  syncInBackground: (config?: { lookbackDays?: number }) => Promise<SyncResult>;
  enableSync: () => Promise<void>;
  disableSync: () => Promise<void>;
  refreshSyncStatus: () => Promise<void>;

  error: HealthConnectError | null;
  clearError: () => void;
}

export const useSyncTracking = (): UseSyncTrackingResult => {
  const { t } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const [isSyncing, setIsSyncing] = useState(false);
  const [isSyncEnabled, setIsSyncEnabled] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState(0);
  const [lastSyncResult, setLastSyncResult] = useState<SyncResult | null>(null);
  const [error, setError] = useState<HealthConnectError | null>(null);

  const refreshSyncStatus = useCallback(async (): Promise<void> => {
    try {
      const [enabled, lastSync, inProgress] = await Promise.all([
        healthDataSyncService.isSyncEnabled(),
        healthDataSyncService.getLastSyncTime(),
        Promise.resolve(healthDataSyncService.isSyncInProgress()),
      ]);

      setIsSyncEnabled(enabled);
      setLastSyncTime(lastSync);
      setIsSyncing(inProgress);
    } catch (err) {
      console.error('Error refreshing sync status:', err);
    }
  }, []);

  const runSync = useCallback(
    async (
      config: { lookbackDays?: number } | undefined,
      trigger: SyncTrigger
    ): Promise<SyncResult> => {
      setError(null);
      setIsSyncing(true);
      const shouldShowFeedback = trigger === 'manual' && Platform.OS !== 'web';

      try {
        const result = await healthDataSyncService.syncFromHealthConnect({ ...config, trigger });
        setLastSyncResult(result);

        if (result.status === SyncStatus.SUCCESS) {
          setLastSyncTime(result.endTime);

          if (shouldShowFeedback && (result.recordsWritten > 0 || result.recordsSkipped > 0)) {
            const message =
              result.recordsWritten > 0
                ? t('snackbar.syncedRecords', { count: result.recordsWritten })
                : t('snackbar.noNewData');

            showSnackbar('success', message);
          }
        } else if (result.status === SyncStatus.ERROR && result.errors.length > 0) {
          const firstError = result.errors[0];
          if (shouldShowFeedback) {
            showSnackbar('error', firstError.getUserMessage());
          }

          if (trigger === 'manual' && !isHealthPermissionError(firstError)) {
            setError(firstError);
          }
        }

        return result;
      } catch (err) {
        const hcError =
          err instanceof HealthConnectError
            ? err
            : HealthConnectErrorFactory.unknownError(err as Error);

        if (shouldShowFeedback) {
          showSnackbar('error', hcError.getUserMessage());
        }

        if (trigger === 'manual' && !isHealthPermissionError(hcError)) {
          setError(hcError);
        }

        const errorResult: SyncResult = {
          status: SyncStatus.ERROR,
          recordsRead: 0,
          recordsWritten: 0,
          recordsSkipped: 0,
          errors: [hcError],
          startTime: Date.now(),
          endTime: Date.now(),
          duration: 0,
        };
        setLastSyncResult(errorResult);
        return errorResult;
      } finally {
        setIsSyncing(false);
        await refreshSyncStatus();
      }
    },
    [refreshSyncStatus, showSnackbar, t]
  );

  const syncNow = useCallback(
    (config?: { lookbackDays?: number }) => runSync(config, 'manual'),
    [runSync]
  );

  const syncInBackground = useCallback(
    (config?: { lookbackDays?: number }) => runSync(config, 'background'),
    [runSync]
  );

  const enableSync = useCallback(async (): Promise<void> => {
    try {
      setError(null);
      await healthDataSyncService.enableSync();
      setIsSyncEnabled(true);

      await syncNow({ lookbackDays: 30 });
    } catch (err) {
      const hcError = err as HealthConnectError;
      console.error('Error enabling sync:', hcError);
      setError(hcError);
      if (Platform.OS !== 'web') {
        showSnackbar('error', t('snackbar.failedToEnableSync'));
      }
    }
  }, [showSnackbar, syncNow, t]);

  const disableSync = useCallback(async (): Promise<void> => {
    try {
      setError(null);
      await healthDataSyncService.disableSync();
      setIsSyncEnabled(false);
      if (Platform.OS !== 'web') {
        showSnackbar('success', t('snackbar.syncDisabledMessage'));
      }
    } catch (err) {
      const hcError = err as HealthConnectError;
      console.error('Error disabling sync:', hcError);
      setError(hcError);
      if (Platform.OS !== 'web') {
        showSnackbar('error', t('snackbar.failedToDisableSync'));
      }
    }
  }, [showSnackbar, t]);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  useEffect(() => {
    const loadStatus = () => {
      void refreshSyncStatus();
    };

    loadStatus();
  }, [refreshSyncStatus]);

  useEffect(() => {
    if (isStaticExport) {
      return;
    }

    const interval = setInterval(() => {
      if (!isSyncing) {
        // eslint-disable-next-line @typescript-eslint/no-floating-promises
        refreshSyncStatus();
      }
    }, 30000);

    return () => clearInterval(interval);
  }, [isSyncing, refreshSyncStatus]);

  return {
    isSyncing,
    isSyncEnabled,
    lastSyncTime,
    lastSyncResult,

    syncNow,
    syncInBackground,
    enableSync,
    disableSync,
    refreshSyncStatus,

    error,
    clearError,
  };
};
