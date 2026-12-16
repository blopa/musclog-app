import {
  AuthorizationStatus,
  authorizationStatusFor,
  isHealthDataAvailableAsync,
  requestAuthorization,
  WorkoutTypeIdentifier,
} from '@kingstinct/react-native-healthkit';
import type {
  ObjectTypeIdentifier,
  SampleTypeIdentifierWriteable,
} from '@kingstinct/react-native-healthkit/types';
import * as Device from 'expo-device';
import { Linking, Platform } from 'react-native';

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

export type HealthRecordType =
  | 'Height'
  | 'Weight'
  | 'BodyFat'
  | 'Nutrition'
  | 'TotalCaloriesBurned'
  | 'BasalMetabolicRate'
  | 'ExerciseSession'
  | 'LeanBodyMass'
  | 'Steps';

export type HealthPermission = { accessType: 'read' | 'write'; recordType: HealthRecordType };

export const REQUIRED_PERMISSIONS: HealthPermission[] = [
  ...REQUIRED_HEALTH_PERMISSIONS,
] as HealthPermission[];

const REQUIRED_READ_PERMISSIONS = REQUIRED_PERMISSIONS.filter(
  (permission) => permission.accessType === 'read'
);

function hkReadTypesForRecord(recordType: string): ObjectTypeIdentifier[] {
  switch (recordType) {
    case 'Height':
      return ['HKQuantityTypeIdentifierHeight'];
    case 'Weight':
      return ['HKQuantityTypeIdentifierBodyMass'];
    case 'BodyFat':
      return ['HKQuantityTypeIdentifierBodyFatPercentage'];
    case 'LeanBodyMass':
      return ['HKQuantityTypeIdentifierLeanBodyMass'];
    case 'Nutrition':
      return ['HKCorrelationTypeIdentifierFood'];
    case 'BasalMetabolicRate':
      return ['HKQuantityTypeIdentifierBasalEnergyBurned'];
    case 'TotalCaloriesBurned':
      return [
        'HKQuantityTypeIdentifierActiveEnergyBurned',
        'HKQuantityTypeIdentifierBasalEnergyBurned',
      ];
    case 'ExerciseSession':
      return [WorkoutTypeIdentifier as unknown as ObjectTypeIdentifier];
    case 'Steps':
      return ['HKQuantityTypeIdentifierStepCount'];
    default:
      return [];
  }
}

function hkWriteTypesForRecord(recordType: string): SampleTypeIdentifierWriteable[] {
  switch (recordType) {
    case 'Height':
      return ['HKQuantityTypeIdentifierHeight'];
    case 'Weight':
      return ['HKQuantityTypeIdentifierBodyMass'];
    case 'BodyFat':
      return ['HKQuantityTypeIdentifierBodyFatPercentage'];
    case 'LeanBodyMass':
      return ['HKQuantityTypeIdentifierLeanBodyMass'];
    case 'Nutrition':
      return ['HKCorrelationTypeIdentifierFood'];
    case 'ExerciseSession':
      return [WorkoutTypeIdentifier as unknown as SampleTypeIdentifierWriteable];
    default:
      return [];
  }
}

function allAuthTypesForRequest(): {
  toRead: ObjectTypeIdentifier[];
  toShare: SampleTypeIdentifierWriteable[];
} {
  const toReadSet = new Set<ObjectTypeIdentifier>();
  const toShareSet = new Set<SampleTypeIdentifierWriteable>();

  for (const p of REQUIRED_HEALTH_PERMISSIONS) {
    if (p.accessType === 'read') {
      hkReadTypesForRecord(p.recordType).forEach((id) => toReadSet.add(id));
    } else {
      hkWriteTypesForRecord(p.recordType).forEach((id) => toShareSet.add(id));
    }
  }

  toShareSet.add('HKQuantityTypeIdentifierDietaryEnergyConsumed');
  toShareSet.add('HKQuantityTypeIdentifierDietaryProtein');
  toShareSet.add('HKQuantityTypeIdentifierDietaryCarbohydrates');
  toShareSet.add('HKQuantityTypeIdentifierDietaryFatTotal');
  toShareSet.add('HKQuantityTypeIdentifierDietaryFiber');

  return {
    toRead: Array.from(toReadSet),
    toShare: Array.from(toShareSet),
  };
}

const PROFILE_CHARACTERISTIC_TYPES: ObjectTypeIdentifier[] = [
  'HKCharacteristicTypeIdentifierDateOfBirth',
  'HKCharacteristicTypeIdentifierBiologicalSex',
];

function hasWriteAuthorization(ids: SampleTypeIdentifierWriteable[]): boolean {
  if (ids.length === 0) {
    return false;
  }

  return ids.every(
    (id) =>
      authorizationStatusFor(id as ObjectTypeIdentifier) === AuthorizationStatus.sharingAuthorized
  );
}

class HealthKitBridgeService {
  private status: HealthConnectStatus = HealthConnectStatus.NOT_INITIALIZED;
  private initializationPromise: Promise<void> | null = null;
  private requestedReadTypeIds = new Set<ObjectTypeIdentifier>();

  getStatus(): HealthConnectStatus {
    return this.status;
  }

  async checkAvailability(): Promise<HealthConnectStatus> {
    if (Platform.OS !== 'ios') {
      this.status = HealthConnectStatus.NOT_SUPPORTED;
      return this.status;
    }

    try {
      const ok = await isHealthDataAvailableAsync();
      this.status = ok ? HealthConnectStatus.AVAILABLE : HealthConnectStatus.NOT_INSTALLED;
      return this.status;
    } catch {
      this.status = HealthConnectStatus.ERROR;
      return this.status;
    }
  }

  async initializeHealthConnect(): Promise<void> {
    if (this.initializationPromise) {
      return this.initializationPromise;
    }

    if (this.status === HealthConnectStatus.AVAILABLE) {
      return Promise.resolve();
    }

    const run = async () => {
      try {
        this.status = HealthConnectStatus.INITIALIZING;
        const availability = await this.checkAvailability();
        if (availability !== HealthConnectStatus.AVAILABLE) {
          throw new HealthConnectError(
            HealthConnectErrorCode.SDK_NOT_AVAILABLE,
            'Health data is not available on this device',
            { retryable: false }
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

    this.initializationPromise = run();
    return this.initializationPromise;
  }

  async requestPermissions(
    permissions: HealthPermission[] = REQUIRED_PERMISSIONS
  ): Promise<{ granted: HealthPermission[]; denied: HealthPermission[] }> {
    await this.ensureInitialized();

    const toRead = new Set<ObjectTypeIdentifier>();
    const requestedReadPermissions = permissions.filter((p) => p.accessType === 'read');

    for (const p of requestedReadPermissions) {
      hkReadTypesForRecord(p.recordType).forEach((id) => toRead.add(id));
    }

    const authorizationRequested = Device.isDevice
      ? await requestAuthorization({ toRead: Array.from(toRead) })
      : true;

    if (authorizationRequested) {
      for (const id of toRead) {
        this.requestedReadTypeIds.add(id);
      }
    }

    const granted: HealthPermission[] = [];
    const denied: HealthPermission[] = [];

    for (const p of requestedReadPermissions) {
      const ok = authorizationRequested && hkReadTypesForRecord(p.recordType).length > 0;
      if (ok) {
        granted.push(p);
      } else {
        denied.push(p);
      }
    }

    return { granted, denied };
  }

  /**
   * The one place the app also asks for date of birth and biological sex, so the quick setup can
   * fill in an age and gender. Settings and sync flows keep using `requestFullAuthorization`, so
   * they never show a sheet with these two extra rows.
   */
  async requestProfileAccess(): Promise<boolean> {
    await this.ensureInitialized();
    const { toRead } = allAuthTypesForRequest();
    if (!Device.isDevice) {
      return true;
    }

    const requested = await requestAuthorization({
      toRead: [...toRead, ...PROFILE_CHARACTERISTIC_TYPES],
    });
    if (requested) {
      for (const id of toRead) {
        this.requestedReadTypeIds.add(id);
      }
    }

    return requested;
  }

  async requestFullAuthorization(): Promise<boolean> {
    await this.ensureInitialized();
    const { toRead } = allAuthTypesForRequest();
    if (!Device.isDevice) {
      return true;
    }

    return requestAuthorization({ toRead });
  }

  async getGrantedPermissions(): Promise<HealthPermission[]> {
    await this.ensureInitialized();
    const granted: HealthPermission[] = [];
    for (const p of REQUIRED_READ_PERMISSIONS) {
      const ok = hkReadTypesForRecord(p.recordType).every((id) =>
        this.requestedReadTypeIds.has(id)
      );

      if (ok) {
        granted.push(p as HealthPermission);
      }
    }

    return granted;
  }

  async hasAllRequiredPermissions(): Promise<boolean> {
    const granted = await this.getGrantedPermissions();
    return REQUIRED_READ_PERMISSIONS.every((req) =>
      granted.some((g) => g.recordType === req.recordType && g.accessType === req.accessType)
    );
  }

  async hasAnyPermission(): Promise<boolean> {
    const granted = await this.getGrantedPermissions();
    return granted.length > 0;
  }

  async hasPermissionForRecordType(
    recordType: HealthRecordType,
    accessType: 'read' | 'write' = 'read'
  ): Promise<boolean> {
    await this.ensureInitialized();
    const ids =
      accessType === 'read' ? hkReadTypesForRecord(recordType) : hkWriteTypesForRecord(recordType);
    if (ids.length === 0) {
      return false;
    }

    return accessType === 'read'
      ? (ids as ObjectTypeIdentifier[]).every((id) => this.requestedReadTypeIds.has(id))
      : hasWriteAuthorization(ids as SampleTypeIdentifierWriteable[]);
  }

  async getGrantedPermissionsByType(): Promise<
    Map<HealthRecordType, { read: boolean; write: boolean }>
  > {
    const permMap = new Map<HealthRecordType, { read: boolean; write: boolean }>();
    const types = Array.from(
      new Set(REQUIRED_READ_PERMISSIONS.map((p) => p.recordType))
    ) as HealthRecordType[];
    for (const recordType of types) {
      permMap.set(recordType, {
        read: await this.hasPermissionForRecordType(recordType, 'read'),
        write: false,
      });
    }

    return permMap;
  }

  async getPermissionStats(): Promise<{
    total: number;
    granted: number;
    percentage: number;
    permissions: { recordType: HealthRecordType; read: boolean; write: boolean }[];
  }> {
    const permMap = await this.getGrantedPermissionsByType();
    const types = Array.from(
      new Set(REQUIRED_READ_PERMISSIONS.map((p) => p.recordType))
    ) as HealthRecordType[];
    const permissions = types.map((recordType) => ({
      recordType,
      ...(permMap.get(recordType) || { read: false, write: false }),
    }));

    const grantedCount = permissions.filter((p) => p.read || p.write).length;
    return {
      total: permissions.length,
      granted: grantedCount,
      percentage:
        permissions.length === 0 ? 0 : Math.round((grantedCount / permissions.length) * 100),
      permissions,
    };
  }

  async revokeAllPermissions(): Promise<void> {
    await this.ensureInitialized();
    await Linking.openSettings();
  }

  async openSettings(): Promise<void> {
    await Linking.openSettings();
  }

  async openDataManagement(): Promise<void> {
    await Linking.openURL('x-apple-health://').catch(() => Linking.openSettings());
  }

  private async ensureInitialized(): Promise<void> {
    if (this.status === HealthConnectStatus.AVAILABLE) {
      return;
    }

    await this.initializeHealthConnect();
  }
}

export const healthConnectService = new HealthKitBridgeService();
