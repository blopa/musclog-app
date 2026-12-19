const mockAsyncStore = new Map<string, string>();

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (key: string) => mockAsyncStore.get(key) ?? null),
    setItem: jest.fn(async (key: string, value: string) => {
      mockAsyncStore.set(key, value);
    }),
    removeItem: jest.fn(async (key: string) => {
      mockAsyncStore.delete(key);
    }),
    clear: jest.fn(async () => {
      mockAsyncStore.clear();
    }),
  },
}));

const mockIsHealthDataAvailableAsync = jest.fn();
const mockRequestAuthorization = jest.fn();
const mockAuthorizationStatusFor = jest.fn();

jest.mock('@kingstinct/react-native-healthkit', () => ({
  AuthorizationStatus: {
    notDetermined: 0,
    sharingDenied: 1,
    sharingAuthorized: 2,
  },
  WorkoutTypeIdentifier: 'HKWorkoutTypeIdentifier',
  isHealthDataAvailableAsync: (...args: unknown[]) => mockIsHealthDataAvailableAsync(...args),
  requestAuthorization: (...args: unknown[]) => mockRequestAuthorization(...args),
  authorizationStatusFor: (...args: unknown[]) => mockAuthorizationStatusFor(...args),
}));

jest.mock('expo-device', () => ({
  isDevice: true,
}));

jest.mock('react-native', () => ({
  Linking: { openSettings: jest.fn(), openURL: jest.fn(async () => {}) },
  Platform: { OS: 'ios' },
}));

const DIETARY_TYPES = [
  'HKQuantityTypeIdentifierDietaryEnergyConsumed',
  'HKQuantityTypeIdentifierDietaryProtein',
  'HKQuantityTypeIdentifierDietaryCarbohydrates',
  'HKQuantityTypeIdentifierDietaryFatTotal',
  'HKQuantityTypeIdentifierDietaryFiber',
];

function loadBridge() {
  return require('../healthConnect.ios') as typeof import('../healthConnect.ios');
}

describe('healthConnect.ios', () => {
  beforeEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
    mockAsyncStore.clear();
    mockIsHealthDataAvailableAsync.mockResolvedValue(true);
    mockRequestAuthorization.mockResolvedValue(true);
    mockAuthorizationStatusFor.mockReturnValue(2);
  });

  it('requests constituent dietary quantity types instead of HKCorrelationTypeIdentifierFood for Nutrition read and write', async () => {
    const { healthConnectService } = loadBridge();

    const result = await healthConnectService.requestPermissions([
      { accessType: 'read', recordType: 'Nutrition' },
      { accessType: 'write', recordType: 'Nutrition' },
    ]);

    expect(mockRequestAuthorization).toHaveBeenCalledTimes(1);
    const [{ toRead, toShare }] = mockRequestAuthorization.mock.calls[0];
    expect(toRead).toEqual(DIETARY_TYPES);
    expect(toShare).toEqual(DIETARY_TYPES);
    expect(toRead).not.toContain('HKCorrelationTypeIdentifierFood');
    expect(toShare).not.toContain('HKCorrelationTypeIdentifierFood');
    expect(result.granted).toEqual([
      { accessType: 'read', recordType: 'Nutrition' },
      { accessType: 'write', recordType: 'Nutrition' },
    ]);
    expect(result.denied).toEqual([]);
  });

  it('wraps a failed HealthKit authorization request', async () => {
    const { healthConnectService } = loadBridge();
    mockRequestAuthorization.mockRejectedValue(new Error('Authorization request failed'));

    await expect(healthConnectService.requestPermissions()).rejects.toMatchObject({
      name: 'HealthConnectError',
      code: 'PERMISSION_REQUEST_FAILED',
    });
  });

  it('requests toShare and classifies write permissions in granted/denied', async () => {
    mockAuthorizationStatusFor.mockImplementation((id: string) =>
      id === 'HKWorkoutTypeIdentifier' ? 1 : 2
    );
    const { healthConnectService } = loadBridge();

    const result = await healthConnectService.requestPermissions([
      { accessType: 'read', recordType: 'Weight' },
      { accessType: 'write', recordType: 'Weight' },
      { accessType: 'write', recordType: 'ExerciseSession' },
    ]);

    expect(mockRequestAuthorization).toHaveBeenCalledWith({
      toRead: ['HKQuantityTypeIdentifierBodyMass'],
      toShare: ['HKQuantityTypeIdentifierBodyMass', 'HKWorkoutTypeIdentifier'],
    });
    expect(result.granted).toEqual([
      { accessType: 'read', recordType: 'Weight' },
      { accessType: 'write', recordType: 'Weight' },
    ]);
    expect(result.denied).toEqual([{ accessType: 'write', recordType: 'ExerciseSession' }]);
  });

  it('includes both toRead and toShare in requestFullAuthorization', async () => {
    const { healthConnectService } = loadBridge();

    const ok = await healthConnectService.requestFullAuthorization();

    expect(ok).toBe(true);
    const [{ toRead, toShare }] = mockRequestAuthorization.mock.calls[0];
    expect(toRead).toEqual(expect.arrayContaining(DIETARY_TYPES));
    expect(toShare).toEqual(expect.arrayContaining(['HKWorkoutTypeIdentifier', ...DIETARY_TYPES]));
    expect(toRead).not.toContain('HKCorrelationTypeIdentifierFood');
    expect(toShare).not.toContain('HKCorrelationTypeIdentifierFood');
  });

  it('persists requestedReadTypeIds to AsyncStorage and hydrates them across cold launches', async () => {
    const firstLaunch = loadBridge().healthConnectService;
    await firstLaunch.requestPermissions([
      { accessType: 'read', recordType: 'Weight' },
      { accessType: 'read', recordType: 'Nutrition' },
    ]);

    const persisted = mockAsyncStore.get('healthkit_requested_read_type_ids');
    expect(persisted).toBeTruthy();
    expect(JSON.parse(persisted!)).toEqual(
      expect.arrayContaining(['HKQuantityTypeIdentifierBodyMass', ...DIETARY_TYPES])
    );

    // Simulate cold launch with a fresh module instance while disk storage retains persisted data.
    jest.resetModules();
    const coldLaunch = loadBridge().healthConnectService;

    await expect(coldLaunch.hasAnyPermission()).resolves.toBe(true);
    await expect(coldLaunch.hasPermissionForRecordType('Weight', 'read')).resolves.toBe(true);
    await expect(coldLaunch.hasPermissionForRecordType('Nutrition', 'read')).resolves.toBe(true);
    const granted = await coldLaunch.getGrantedPermissions();
    expect(granted).toEqual(
      expect.arrayContaining([
        { accessType: 'read', recordType: 'Weight' },
        { accessType: 'read', recordType: 'Nutrition' },
      ])
    );
  });
});
