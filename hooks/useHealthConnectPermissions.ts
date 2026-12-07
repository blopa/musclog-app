import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';
import type { Permission } from 'react-native-health-connect';

import { useSnackbar } from '@/context/SnackbarContext';
import { healthConnectService, HealthConnectStatus } from '@/services/healthConnect';
import { HealthConnectError } from '@/services/healthConnectErrors';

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
      setStatus(HealthConnectStatus.ERROR);

      if (hcError.code === 'SDK_NOT_AVAILABLE') {
        showSnackbar('error', hcError.getUserMessage());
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
      const result = await healthConnectService.requestPermissions();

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

    initialize,
    requestPermissions,
    checkPermissions,
    openSettings,
    openDataManagement,

    error,
    clearError,
  };
};
