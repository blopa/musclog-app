import { MS_PER_SOLAR_DAY } from '@/utils/calendarDate';

const mockReadRecords = jest.fn();
const mockRequestPermissions = jest.fn();
const mockGetGrantedPermissions = jest.fn();
const mockIsReadHistoryAvailable = jest.fn();
const mockHasAnyPermission = jest.fn();
const mockInitializeHealthConnect = jest.fn();
const mockGetStatus = jest.fn();
const mockRequestProfileAccess = jest.fn();

jest.mock('@/services/healthConnect', () => ({
  HealthConnectStatus: { AVAILABLE: 'AVAILABLE', NOT_INSTALLED: 'NOT_INSTALLED' },
  REQUIRED_PERMISSIONS: [{ accessType: 'read', recordType: 'Weight' }],
  READ_HEALTH_DATA_HISTORY_PERMISSION: {
    accessType: 'read',
    recordType: 'ReadHealthDataHistory',
  },
  healthConnectService: {
    readRecords: (...args: unknown[]) => mockReadRecords(...args),
    requestPermissions: (...args: unknown[]) => mockRequestPermissions(...args),
    getGrantedPermissions: (...args: unknown[]) => mockGetGrantedPermissions(...args),
    isReadHistoryAvailable: (...args: unknown[]) => mockIsReadHistoryAvailable(...args),
    hasAnyPermission: (...args: unknown[]) => mockHasAnyPermission(...args),
    initializeHealthConnect: (...args: unknown[]) => mockInitializeHealthConnect(...args),
    getStatus: (...args: unknown[]) => mockGetStatus(...args),
    requestProfileAccess: (...args: unknown[]) => mockRequestProfileAccess(...args),
  },
}));

jest.mock('@/services/healthConnect.ios', () => ({
  HealthConnectStatus: { AVAILABLE: 'AVAILABLE', NOT_INSTALLED: 'NOT_INSTALLED' },
  REQUIRED_PERMISSIONS: [{ accessType: 'read', recordType: 'Weight' }],
  healthConnectService: {
    readRecords: (...args: unknown[]) => mockReadRecords(...args),
    requestPermissions: (...args: unknown[]) => mockRequestPermissions(...args),
    getGrantedPermissions: (...args: unknown[]) => mockGetGrantedPermissions(...args),
    isReadHistoryAvailable: (...args: unknown[]) => mockIsReadHistoryAvailable(...args),
    hasAnyPermission: (...args: unknown[]) => mockHasAnyPermission(...args),
    initializeHealthConnect: (...args: unknown[]) => mockInitializeHealthConnect(...args),
    getStatus: (...args: unknown[]) => mockGetStatus(...args),
    requestProfileAccess: (...args: unknown[]) => mockRequestProfileAccess(...args),
  },
}));

const mockRecordPermissionOutcome = jest.fn();
const mockGetPermissionDismissals = jest.fn();
jest.mock('@/utils/healthPermissionCancellations', () => ({
  getPermissionDismissals: () => mockGetPermissionDismissals(),
  isPermissionPromptLocked: (count: number) => count >= 2,
  recordPermissionOutcome: (...args: unknown[]) => mockRecordPermissionOutcome(...args),
}));

const mockQueryQuantitySamples = jest.fn();
const mockGetDateOfBirth = jest.fn();
const mockGetBiologicalSex = jest.fn();
jest.mock('@kingstinct/react-native-healthkit', () => ({
  queryQuantitySamples: (...args: unknown[]) => mockQueryQuantitySamples(...args),
  getDateOfBirth: () => mockGetDateOfBirth(),
  getBiologicalSex: () => mockGetBiologicalSex(),
}));

import * as androidPrefill from '@/services/healthBodyMetricsPrefill.android';
import * as iosPrefill from '@/services/healthBodyMetricsPrefill.ios';

const NOW = Date.UTC(2026, 11, 16, 12, 0, 0);

describe('healthBodyMetricsPrefill', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetPermissionDismissals.mockResolvedValue(0);
    mockGetGrantedPermissions.mockResolvedValue([]);
    mockRecordPermissionOutcome.mockResolvedValue(0);
    mockInitializeHealthConnect.mockResolvedValue(undefined);
    mockGetStatus.mockReturnValue('AVAILABLE');
  });

  describe('Android', () => {
    it('reads each type newest-first with its own lookback window and preserves metadata.id', async () => {
      mockReadRecords.mockImplementation(async (type: string) => {
        if (type === 'Weight') {
          return {
            records: [
              {
                weight: { inKilograms: 75.5 },
                time: new Date(NOW - 5 * MS_PER_SOLAR_DAY).toISOString(),
                metadata: { id: 'hc-weight-1' },
              },
            ],
          };
        }

        if (type === 'Height') {
          return {
            records: [
              {
                height: { inMeters: 1.8 },
                time: new Date(NOW - 1000 * MS_PER_SOLAR_DAY).toISOString(),
                metadata: { id: 'hc-height-1' },
              },
            ],
          };
        }

        return { records: [] };
      });

      const profile = await androidPrefill.fetchHealthProfile(NOW);

      expect(profile).toEqual({
        weight: {
          kg: 75.5,
          measuredAtMs: NOW - 5 * MS_PER_SOLAR_DAY,
          externalId: 'hc-weight-1',
        },
        height: {
          cm: 180,
          measuredAtMs: NOW - 1000 * MS_PER_SOLAR_DAY,
          externalId: 'hc-height-1',
        },
      });

      expect(mockReadRecords).toHaveBeenCalledWith(
        'Weight',
        {
          operator: 'between',
          startTime: new Date(NOW - 365 * MS_PER_SOLAR_DAY).toISOString(),
          endTime: new Date(NOW).toISOString(),
        },
        { pageSize: 1, ascendingOrder: false }
      );
      expect(mockReadRecords).toHaveBeenCalledWith(
        'Height',
        {
          operator: 'between',
          startTime: new Date(NOW - 7300 * MS_PER_SOLAR_DAY).toISOString(),
          endTime: new Date(NOW).toISOString(),
        },
        { pageSize: 1, ascendingOrder: false }
      );
      expect(mockReadRecords).toHaveBeenCalledWith(
        'BodyFat',
        {
          operator: 'between',
          startTime: new Date(NOW - 90 * MS_PER_SOLAR_DAY).toISOString(),
          endTime: new Date(NOW).toISOString(),
        },
        { pageSize: 1, ascendingOrder: false }
      );
    });

    it('requests READ_HEALTH_DATA_HISTORY only when getFeatureStatus says it is available', async () => {
      mockIsReadHistoryAvailable.mockResolvedValueOnce(true);
      mockRequestPermissions.mockResolvedValueOnce({
        granted: [{ accessType: 'read', recordType: 'Weight' }],
        denied: [],
      });

      const resWithHistory = await androidPrefill.requestHealthProfileAccess();
      expect(resWithHistory).toEqual({ grantedAny: true });
      expect(mockRequestPermissions).toHaveBeenLastCalledWith([
        { accessType: 'read', recordType: 'Weight' },
        { accessType: 'read', recordType: 'ReadHealthDataHistory' },
      ]);
      expect(mockRecordPermissionOutcome).toHaveBeenCalledWith({
        grantedBefore: 0,
        grantedAfter: 1,
        deniedAfter: 0,
      });

      mockIsReadHistoryAvailable.mockResolvedValueOnce(false);
      mockRequestPermissions.mockResolvedValueOnce({ granted: [], denied: [] });
      const resWithoutHistory = await androidPrefill.requestHealthProfileAccess();
      expect(resWithoutHistory).toEqual({ grantedAny: false });
      expect(mockRequestPermissions).toHaveBeenLastCalledWith([
        { accessType: 'read', recordType: 'Weight' },
      ]);
    });
  });

  describe('iOS', () => {
    it('reads per-type windows, sample uuid, date of birth, and maps biological sex', async () => {
      mockQueryQuantitySamples.mockImplementation(async (id: string) => {
        if (id === 'HKQuantityTypeIdentifierBodyMass') {
          return [{ quantity: 68, startDate: new Date(NOW - 2 * MS_PER_SOLAR_DAY), uuid: 'hk-w' }];
        }

        if (id === 'HKQuantityTypeIdentifierHeight') {
          return [
            { quantity: 1.72, startDate: new Date(NOW - 800 * MS_PER_SOLAR_DAY), uuid: 'hk-h' },
          ];
        }

        return [];
      });
      const dob = new Date(Date.UTC(1995, 3, 12));
      mockGetDateOfBirth.mockReturnValue(dob);
      mockGetBiologicalSex.mockReturnValue(1); // female

      const profile = await iosPrefill.fetchHealthProfile(NOW);

      expect(profile).toEqual({
        weight: { kg: 68, measuredAtMs: NOW - 2 * MS_PER_SOLAR_DAY, externalId: 'hk-w' },
        height: { cm: 172, measuredAtMs: NOW - 800 * MS_PER_SOLAR_DAY, externalId: 'hk-h' },
        dateOfBirthMs: dob.getTime(),
        gender: 'female',
      });

      mockGetBiologicalSex.mockReturnValue(0); // notSet
      const unsetProfile = await iosPrefill.fetchHealthProfile(NOW);
      expect(unsetProfile.gender).toBeUndefined();
    });

    it('reads the body fat fraction as a percentage', async () => {
      mockQueryQuantitySamples.mockImplementation(async (id: string) =>
        id === 'HKQuantityTypeIdentifierBodyFatPercentage'
          ? [{ quantity: 0.18, startDate: new Date(NOW - MS_PER_SOLAR_DAY), uuid: 'hk-bf' }]
          : []
      );

      const profile = await iosPrefill.fetchHealthProfile(NOW);

      expect(profile.bodyFat?.pct).toBeCloseTo(18);
    });

    it('requests profile access through healthConnectService.requestProfileAccess', async () => {
      mockRequestProfileAccess.mockResolvedValue(true);

      expect(await iosPrefill.requestHealthProfileAccess()).toEqual({ grantedAny: true });
      expect(mockRequestProfileAccess).toHaveBeenCalledTimes(1);
    });
  });
});
