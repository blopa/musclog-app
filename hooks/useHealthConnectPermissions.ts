import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';
import type { Permission } from 'react-native-health-connect';

import { useSnackbar } from '@/context/SnackbarContext';
import { healthConnectService, HealthConnectStatus } from '@/services/healthConnect';
import { HealthConnectError } from '@/services/healthConnectErrors';
import {
  getPermissionDismissals,
  isPermissionPromptLocked,
  recordPermissionOutcome,
  resetPermissionDismissals,
} from '@/utils/healthPermissionCancellations';

export interface PermissionStats {
  total: number;
  granted: number;
  percentage: number;
  permissions: { recordType: string; read: boolean; write: boolean }[];
}

export interface UseHealthConnectResult {
  status: HealthConnectStatus;
  isAvailable: boolean;
  isInitialized: boolean;
  isInitializing: boolean;

  hasAllPermissions: boolean;
  hasAnyPermission: boolean;
  permissionStats: PermissionStats | null;
  isCheckingPermissions: boolean;
  /** Android stopped showing the permission sheet after two dismissals; only settings can grant now. */
  permissionPromptLocked: boolean;
  /** Android 13 and older without Health Connect installed (or needing an update). */
  needsHealthConnectInstall: boolean;

  initialize: () => Promise<boolean>;
  requestPermissions: () => Promise<boolean>;
  checkPermissions: () => Promise<void>;
  openSettings: () => Promise<void>;
  openDataManagement: () => Promise<void>;

  error: HealthConnectError | null;
  clearError: () => void;
}

export const useHealthConnectPermissions = (): UseHealthConnectResult => {
  const { t } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const [status, setStatus] = useState<HealthConnectStatus>(HealthConnectStatus.NOT_INITIALIZED);
  const [hasAllPermissions, setHasAllPermissions] = useState(false);
  const [hasAnyPermission, setHasAnyPermission] = useState(false);
  const [permissionStats, setPermissionStats] = useState<PermissionStats | null>(null);
  const [isCheckingPermissions, setIsCheckingPermissions] = useState(false);
  const [error, setError] = useState<HealthConnectError | null>(null);
  const [permissionPromptLocked, setPermissionPromptLocked] = useState(false);

  const needsHealthConnectInstall =
    Platform.OS === 'android' && status === HealthConnectStatus.NOT_INSTALLED;
  const isAvailable = status === HealthConnectStatus.AVAILABLE;
  const isInitialized = status === HealthConnectStatus.AVAILABLE;
  const isInitializing = status === HealthConnectStatus.INITIALIZING;

  const initialize = useCallback(async (): Promise<boolean> => {
    if (Platform.OS === 'web') {
      setStatus(HealthConnectStatus.NOT_SUPPORTED);
      return false;
    }

    try {
      setError(null);
      await healthConnectService.initializeHealthConnect();
      setStatus(healthConnectService.getStatus());
      return true;
    } catch (err) {
      const hcError = err as HealthConnectError;
      console.error('Health Connect initialization failed:', hcError);
      setError(hcError);

      if (hcError.code === 'SDK_NOT_AVAILABLE') {
        // Keep "not installed" apart from a plain failure: only it gets the Play Store button.
        const availability =
          Platform.OS === 'android'
            ? await healthConnectService.checkAvailability().catch(() => HealthConnectStatus.ERROR)
            : HealthConnectStatus.ERROR;
        setStatus(availability);
        showSnackbar('error', hcError.getUserMessage());
      } else {
        setStatus(HealthConnectStatus.ERROR);
      }

      return false;
    }
  }, [showSnackbar]);

  const checkPermissions = useCallback(async (): Promise<void> => {
    if (!isAvailable) {
      return;
    }

    try {
      setIsCheckingPermissions(true);
      setError(null);

      const [hasAll, hasAny, stats] = await Promise.all([
        healthConnectService.hasAllRequiredPermissions(),
        healthConnectService.hasAnyPermission(),
        healthConnectService.getPermissionStats(),
      ]);

      setHasAllPermissions(hasAll);
      setHasAnyPermission(hasAny);
      setPermissionStats(stats);

      if (hasAll && Platform.OS === 'android') {
        await resetPermissionDismissals();
        setPermissionPromptLocked(false);
      }
    } catch (err) {
      const hcError = err as HealthConnectError;
      console.error('Error checking permissions:', hcError);
      setError(hcError);
      setHasAllPermissions(false);
      setHasAnyPermission(false);
      setPermissionStats(null);
    } finally {
      setIsCheckingPermissions(false);
    }
  }, [isAvailable]);

  const openSettings = useCallback(async (): Promise<void> => {
    if (!isAvailable) {
      return;
    }

    try {
      await healthConnectService.openSettings();
    } catch (err) {
      const hcError = err as HealthConnectError;
      console.error('Error opening settings:', hcError);
      setError(hcError);
    }
  }, [isAvailable]);

  const requestPermissions = useCallback(async (): Promise<boolean> => {
    if (!isAvailable) {
      showSnackbar('error', t('healthConnect.initializeFirst'));
      return false;
    }

    try {
      setError(null);
      const grantedBefore =
        Platform.OS === 'android'
          ? await healthConnectService
              .getGrantedPermissions()
              .then((granted) => granted.length)
              .catch(() => 0)
          : 0;
      const result = await healthConnectService.requestPermissions();

      if (Platform.OS === 'android') {
        const dismissals = await recordPermissionOutcome({
          grantedBefore,
          grantedAfter: result.granted.length,
          deniedAfter: result.denied.length,
        });
        setPermissionPromptLocked(isPermissionPromptLocked(dismissals));
      }

      const hasRequiredPermissions = result.denied.length === 0;
      const hasAnyGrantedPermission = result.granted.length > 0;
      const stats = await healthConnectService.getPermissionStats();

      setHasAllPermissions(hasRequiredPermissions);
      setHasAnyPermission(hasAnyGrantedPermission);
      setPermissionStats(stats);

      if (!hasRequiredPermissions) {
        const deniedTypes = result.denied.map((p: Permission) => p.recordType).join(', ');
        showSnackbar('error', t('healthConnect.permissionsDenied', { types: deniedTypes }), {
          action: t('healthConnect.openSettings'),
          // eslint-disable-next-line @typescript-eslint/no-misused-promises
          onAction: () => openSettings(),
          duration: 2000,
        });
      }

      return hasRequiredPermissions;
    } catch (err) {
      const hcError = err as HealthConnectError;
      console.error('Error requesting permissions:', hcError);
      setError(hcError);
      showSnackbar('error', hcError.getUserMessage());
      return false;
    }
  }, [isAvailable, openSettings, showSnackbar, t]);

  const openDataManagement = useCallback(async (): Promise<void> => {
    if (!isAvailable) {
      return;
    }

    try {
      await healthConnectService.openDataManagement();
    } catch (err) {
      const hcError = err as HealthConnectError;
      console.error('Error opening data management:', hcError);
      setError(hcError);
    }
  }, [isAvailable]);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'ios' && Platform.OS !== 'android') {
      return;
    }

    const run = () => {
      void initialize();
    };

    run();
  }, [initialize]);

  useEffect(() => {
    if (Platform.OS !== 'android') {
      return;
    }

    void getPermissionDismissals().then((dismissals) =>
      setPermissionPromptLocked(isPermissionPromptLocked(dismissals))
    );
  }, []);

  useEffect(() => {
    if (!isInitialized) {
      return;
    }

    const run = () => {
      void checkPermissions();
    };

    run();
  }, [isInitialized, checkPermissions]);

  return {
    status,
    isAvailable,
    isInitialized,
    isInitializing,

    hasAllPermissions,
    hasAnyPermission,
    permissionStats,
    isCheckingPermissions,
    permissionPromptLocked,
    needsHealthConnectInstall,

    initialize,
    requestPermissions,
    checkPermissions,
    openSettings,
    openDataManagement,

    error,
    clearError,
  };
};
