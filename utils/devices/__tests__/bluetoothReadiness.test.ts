import { accessCopyVariant, bluetoothReadiness } from '@/utils/devices/bluetoothReadiness';

describe('accessCopyVariant', () => {
  it('uses the iOS Bluetooth copy on iOS', () => {
    expect(accessCopyVariant('ios', 17)).toBe('iosBluetooth');
  });

  it('uses location copy on Android 11 (API 30)', () => {
    expect(accessCopyVariant('android', 30)).toBe('location');
    expect(accessCopyVariant('android', '30')).toBe('location');
  });

  it('uses nearby devices copy on Android 12 (API 31) and later', () => {
    expect(accessCopyVariant('android', 31)).toBe('nearbyDevices');
    expect(accessCopyVariant('android', '34')).toBe('nearbyDevices');
  });
});

describe('bluetoothReadiness', () => {
  it('is ready when access is granted and the adapter is on', () => {
    expect(bluetoothReadiness('poweredOn', 'granted')).toBe('ready');
  });

  it('is ready when access is granted and the adapter state is still unknown', () => {
    expect(bluetoothReadiness('unknown', 'granted')).toBe('ready');
  });

  it.each(['poweredOff', 'resetting'] as const)(
    'is bluetoothOff when the adapter is %s',
    (adapter) => {
      expect(bluetoothReadiness(adapter, 'granted')).toBe('bluetoothOff');
    }
  );

  it.each(['denied', 'notDetermined'] as const)('needs access when access is %s', (access) => {
    expect(bluetoothReadiness('poweredOn', access)).toBe('needsAccess');
  });

  it('is access blocked when access is blocked', () => {
    expect(bluetoothReadiness('poweredOn', 'blocked')).toBe('accessBlocked');
  });

  it('is access blocked when the adapter is unauthorized', () => {
    expect(bluetoothReadiness('unauthorized', 'granted')).toBe('accessBlocked');
  });

  it('is unsupported when access is unsupported', () => {
    expect(bluetoothReadiness('poweredOn', 'unsupported')).toBe('unsupported');
  });

  it('is unsupported when the adapter is unsupported', () => {
    expect(bluetoothReadiness('unsupported', 'granted')).toBe('unsupported');
  });

  it('prefers unsupported over blocked access', () => {
    expect(bluetoothReadiness('unsupported', 'blocked')).toBe('unsupported');
  });

  it('prefers blocked access over missing permission', () => {
    expect(bluetoothReadiness('poweredOn', 'blocked')).toBe('accessBlocked');
    expect(bluetoothReadiness('unauthorized', 'denied')).toBe('accessBlocked');
  });

  it('asks for access before reporting bluetooth off', () => {
    expect(bluetoothReadiness('poweredOff', 'notDetermined')).toBe('needsAccess');
  });
});
