import { Platform } from 'react-native';
import {
  aggregateGroupByPeriod,
  aggregateRecord,
  type AggregateResult,
  type AggregateResultRecordType,
  type AggregationGroupResult,
  deleteRecordsByTimeRange,
  deleteRecordsByUuids,
  FeatureStatus,
  getFeatureStatus,
  getGrantedPermissions,
  getSdkStatus,
  HealthConnectFeature,
  type HealthConnectRecord,
  initialize,
  insertRecords,
  openHealthConnectDataManagement,
  openHealthConnectSettings,
  type Permission,
  type ReadHealthDataHistoryPermission,
  readRecords,
  type ReadRecordsResult,
  type RecordType,
  requestPermission,
  revokeAllPermissions,
  SdkAvailabilityStatus,
} from 'react-native-health-connect';

import {
  HealthConnectError,
  HealthConnectErrorCode,
  HealthConnectErrorFactory,
} from './healthConnectErrors';
import { REQUIRED_HEALTH_PERMISSIONS } from './healthPermissionsShared';

export enum HealthConnectStatus {
  NOT_INITIALIZED = 'NOT_INITIALIZED',
  INITIALIZING = 'INITIALIZING',
  AVAILABLE = 'AVAILABLE',
  NOT_SUPPORTED = 'NOT_SUPPORTED',
  NOT_INSTALLED = 'NOT_INSTALLED',
  ERROR = 'ERROR',
}

export interface TimeRangeFilter {
  operator: 'between';
  startTime: string;
  endTime: string;
}

export const REQUIRED_PERMISSIONS: Permission[] = [
  ...(REQUIRED_HEALTH_PERMISSIONS as Permission[]),
];

export type RequestablePermission = Permission | ReadHealthDataHistoryPermission;

class HealthConnectService {
  private status: HealthConnectStatus = HealthConnectStatus.NOT_INITIALIZED;
  private initializationPromise: Promise<void> | null = null;

  getStatus(): HealthConnectStatus {
    return this.status;
  }

  async checkAvailability(): Promise<HealthConnectStatus> {
    if (Platform.OS !== 'android') {
      this.status = HealthConnectStatus.NOT_SUPPORTED;
      return this.status;
    }

    try {
      const sdkStatus = await getSdkStatus();

      switch (sdkStatus) {
        case SdkAvailabilityStatus.SDK_AVAILABLE:
          this.status = HealthConnectStatus.AVAILABLE;
          break;
        case SdkAvailabilityStatus.SDK_UNAVAILABLE:
        case SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED:
          this.status = HealthConnectStatus.NOT_INSTALLED;
          break;
        default:
          this.status = HealthConnectStatus.ERROR;
      }

      return this.status;
    } catch (error) {
      console.error('Error checking Health Connect availability:', error);
      this.status = HealthConnectStatus.ERROR;
      throw HealthConnectErrorFactory.sdkNotAvailable(error as Error);
    }
  }

  async initializeHealthConnect(): Promise<void> {
    if (this.initializationPromise) {
      return this.initializationPromise;
    }

    if (this.status === HealthConnectStatus.AVAILABLE) {
      return Promise.resolve();
    }

    const initializeHealthConnect = async () => {
      try {
        this.status = HealthConnectStatus.INITIALIZING;

        const availabilityStatus = await this.checkAvailability();

        if (availabilityStatus === HealthConnectStatus.NOT_SUPPORTED) {
          throw new HealthConnectError(
            HealthConnectErrorCode.SDK_NOT_AVAILABLE,
            'Health Connect is not supported on this platform',
            { retryable: false }
          );
        }

        if (availabilityStatus === HealthConnectStatus.NOT_INSTALLED) {
          throw new HealthConnectError(
            HealthConnectErrorCode.SDK_NOT_AVAILABLE,
            'Health Connect is not installed on this device',
            { retryable: false }
          );
        }

        const isInitialized = await initialize();

        if (!isInitialized) {
          throw new HealthConnectError(
            HealthConnectErrorCode.INITIALIZATION_FAILED,
            'Failed to initialize Health Connect SDK',
            { retryable: true }
          );
        }

        this.status = HealthConnectStatus.AVAILABLE;
      } catch (error) {
        this.status = HealthConnectStatus.ERROR;
        this.initializationPromise = null;
        throw error instanceof HealthConnectError
          ? error
          : HealthConnectErrorFactory.unknownError(error as Error);
      }
    };

    this.initializationPromise = initializeHealthConnect();

    return this.initializationPromise;
  }

  async isReadHistoryAvailable(): Promise<boolean> {
    try {
      await this.ensureInitialized();
      return (
        (await getFeatureStatus(HealthConnectFeature.READ_HEALTH_DATA_HISTORY)) ===
        FeatureStatus.AVAILABLE
      );
    } catch {
      return false;
    }
  }

  async requestProfileAccess(): Promise<boolean> {
    return false;
  }

  async requestPermissions(
    permissions: RequestablePermission[] = REQUIRED_PERMISSIONS
  ): Promise<{ granted: RequestablePermission[]; denied: RequestablePermission[] }> {
    try {
      await this.ensureInitialized();

      const grantedPermissions = await requestPermission(permissions);

      const granted: RequestablePermission[] = [];
      const denied: RequestablePermission[] = [];

      for (const requested of permissions) {
        const isGranted = grantedPermissions.some(
          (p) => p.recordType === requested.recordType && p.accessType === requested.accessType
        );

        if (isGranted) {
          granted.push(requested);
        } else {
          denied.push(requested);
        }
      }

      if (denied.length > 0) {
        console.warn('Some Health Connect permissions were denied:', denied);
      }

      return { granted, denied };
    } catch (error) {
      console.error('Error requesting Health Connect permissions:', error);
      throw new HealthConnectError(
        HealthConnectErrorCode.PERMISSION_REQUEST_FAILED,
        'Failed to request Health Connect permissions',
        {
          originalError: error as Error,
          retryable: true,
        }
      );
    }
  }

  async getGrantedPermissions(): Promise<Permission[]> {
    try {
      await this.ensureInitialized();
      return (await getGrantedPermissions()) as Permission[];
    } catch (error) {
      console.error('Error getting granted permissions:', error);
      throw HealthConnectErrorFactory.unknownError(error as Error);
    }
  }

  async hasAllRequiredPermissions(): Promise<boolean> {
    try {
      const granted = await this.getGrantedPermissions();

      return REQUIRED_PERMISSIONS.every((required) =>
        granted.some(
          (g) => g.recordType === required.recordType && g.accessType === required.accessType
        )
      );
    } catch (error) {
      console.error('Error checking required permissions:', error);
      return false;
    }
  }

  async hasAnyPermission(): Promise<boolean> {
    try {
      const granted = await this.getGrantedPermissions();
      return granted.length > 0;
    } catch (error) {
      console.error('Error checking any permissions:', error);
      return false;
    }
  }

  async hasPermissionForRecordType(
    recordType: RecordType,
    accessType: 'read' | 'write' = 'read'
  ): Promise<boolean> {
    try {
      const granted = await this.getGrantedPermissions();
      return granted.some((g) => g.recordType === recordType && g.accessType === accessType);
    } catch (error) {
      console.error(`Error checking permission for ${recordType}:`, error);
      return false;
    }
  }

  async getGrantedPermissionsByType(): Promise<Map<RecordType, { read: boolean; write: boolean }>> {
    try {
      const granted = await this.getGrantedPermissions();
      const permMap = new Map<RecordType, { read: boolean; write: boolean }>();

      const allRecordTypes = Array.from(
        new Set(REQUIRED_PERMISSIONS.map((p) => p.recordType))
      ) as RecordType[];

      for (const recordType of allRecordTypes) {
        permMap.set(recordType, {
          read: granted.some((g) => g.recordType === recordType && g.accessType === 'read'),
          write: granted.some((g) => g.recordType === recordType && g.accessType === 'write'),
        });
      }

      return permMap;
    } catch (error) {
      console.error('Error getting permissions by type:', error);
      return new Map();
    }
  }

  async getPermissionStats(): Promise<{
    total: number;
    granted: number;
    percentage: number;
    permissions: { recordType: RecordType; read: boolean; write: boolean }[];
  }> {
    try {
      const permMap = await this.getGrantedPermissionsByType();
      const allRecordTypes = Array.from(
        new Set(REQUIRED_PERMISSIONS.map((p) => p.recordType))
      ) as RecordType[];

      const permissions = allRecordTypes.map((recordType) => ({
        recordType,
        ...(permMap.get(recordType) || { read: false, write: false }),
      }));

      const grantedCount = permissions.filter((p) => p.read || p.write).length;

      return {
        total: permissions.length,
        granted: grantedCount,
        percentage: Math.round((grantedCount / permissions.length) * 100),
        permissions,
      };
    } catch (error) {
      console.error('Error getting permission stats:', error);
      return {
        total: 0,
        granted: 0,
        percentage: 0,
        permissions: [],
      };
    }
  }

  async revokeAllPermissions(): Promise<void> {
    try {
      await this.ensureInitialized();
      await revokeAllPermissions();
    } catch (error) {
      console.error('Error revoking permissions:', error);
      throw HealthConnectErrorFactory.unknownError(error as Error);
    }
  }

  async readRecords<T extends RecordType>(
    recordType: T,
    timeRangeFilter: TimeRangeFilter,
    options: { pageToken?: string; pageSize?: number; ascendingOrder?: boolean } = {}
  ): Promise<ReadRecordsResult<T>> {
    try {
      await this.ensureInitialized();

      if (timeRangeFilter.startTime >= timeRangeFilter.endTime) {
        throw new HealthConnectError(
          HealthConnectErrorCode.INVALID_TIME_RANGE,
          'Start time must be before end time',
          { retryable: false, context: { timeRangeFilter } }
        );
      }

      const result = await readRecords(recordType, {
        timeRangeFilter,
        ...(options.pageToken ? { pageToken: options.pageToken } : {}),
        ...(options.pageSize ? { pageSize: options.pageSize } : {}),
        ...(options.ascendingOrder !== undefined ? { ascendingOrder: options.ascendingOrder } : {}),
      });
      return result as ReadRecordsResult<T>;
    } catch (error) {
      if (error instanceof HealthConnectError) {
        throw error;
      }

      console.error(`Error reading ${recordType} records:`, error);
      throw HealthConnectErrorFactory.readFailed(recordType, error as Error);
    }
  }

  async insertRecords(records: HealthConnectRecord[]): Promise<string[]> {
    try {
      await this.ensureInitialized();

      if (records.length === 0) {
        return [];
      }

      const recordIds = await insertRecords(records);
      return recordIds;
    } catch (error) {
      console.error('Error inserting records:', error);
      throw new HealthConnectError(
        HealthConnectErrorCode.WRITE_FAILED,
        'Failed to insert records to Health Connect',
        {
          originalError: error as Error,
          retryable: true,
          context: { recordCount: records.length },
        }
      );
    }
  }

  async aggregateRecords<T extends AggregateResultRecordType>(
    recordType: T,
    timeRangeFilter: TimeRangeFilter,
    metricTypes?: string[]
  ): Promise<AggregateResult<T>> {
    try {
      await this.ensureInitialized();

      const result = await aggregateRecord<T>({
        recordType,
        timeRangeFilter,
        dataOriginFilter: [],
      });

      return result as AggregateResult<T>;
    } catch (error) {
      console.error(`Error aggregating ${recordType} records:`, error);
      throw HealthConnectErrorFactory.readFailed(recordType, error as Error);
    }
  }

  async aggregateRecordsByDay<T extends AggregateResultRecordType>(
    recordType: T,
    timeRangeFilter: TimeRangeFilter
  ): Promise<AggregationGroupResult<T>[]> {
    try {
      await this.ensureInitialized();

      return await aggregateGroupByPeriod<T>({
        recordType,
        timeRangeFilter,
        timeRangeSlicer: { period: 'DAYS', length: 1 },
        dataOriginFilter: [],
      });
    } catch (error) {
      console.error(`Error aggregating ${recordType} records by day:`, error);
      throw HealthConnectErrorFactory.readFailed(recordType, error as Error);
    }
  }

  async deleteRecordsByUuids(recordType: RecordType, recordIdsList: string[]): Promise<void> {
    try {
      await this.ensureInitialized();

      if (recordIdsList.length === 0) {
        return;
      }

      await deleteRecordsByUuids(recordType, recordIdsList, []);
    } catch (error) {
      console.error(`Error deleting ${recordType} records by UUIDs:`, error);
      throw HealthConnectErrorFactory.writeFailed(recordType, error as Error);
    }
  }

  async deleteRecordsByTimeRange(
    recordType: RecordType,
    timeRangeFilter: TimeRangeFilter
  ): Promise<void> {
    try {
      await this.ensureInitialized();

      await deleteRecordsByTimeRange(recordType, timeRangeFilter);
    } catch (error) {
      console.error(`Error deleting ${recordType} records by time range:`, error);
      throw HealthConnectErrorFactory.writeFailed(recordType, error as Error);
    }
  }

  async openSettings(): Promise<void> {
    try {
      await this.ensureInitialized();
      // eslint-disable-next-line @typescript-eslint/await-thenable
      await openHealthConnectSettings();
    } catch (error) {
      console.error('Error opening Health Connect settings:', error);
      throw HealthConnectErrorFactory.unknownError(error as Error);
    }
  }

  async openDataManagement(): Promise<void> {
    try {
      await this.ensureInitialized();
      // eslint-disable-next-line @typescript-eslint/await-thenable
      await openHealthConnectDataManagement();
    } catch (error) {
      console.error('Error opening Health Connect data management:', error);
      throw HealthConnectErrorFactory.unknownError(error as Error);
    }
  }

  private async ensureInitialized(): Promise<void> {
    if (this.status === HealthConnectStatus.AVAILABLE) {
      return;
    }

    await this.initializeHealthConnect();
  }
}

export const healthConnectService = new HealthConnectService();
