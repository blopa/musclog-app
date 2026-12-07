export type BluetoothAdapterState =
  'unknown' | 'unsupported' | 'unauthorized' | 'resetting' | 'poweredOff' | 'poweredOn';

export type BluetoothAccess = 'granted' | 'notDetermined' | 'denied' | 'blocked' | 'unsupported';

export type BluetoothReadiness =
  'ready' | 'needsAccess' | 'accessBlocked' | 'bluetoothOff' | 'unsupported';

export type AccessCopyVariant = 'nearbyDevices' | 'location' | 'iosBluetooth';

export const ANDROID_NEARBY_DEVICES_API = 31;

export function bluetoothReadiness(
  adapter: BluetoothAdapterState,
  access: BluetoothAccess
): BluetoothReadiness {
  if (access === 'unsupported' || adapter === 'unsupported') {
    return 'unsupported';
  }

  if (access === 'blocked' || adapter === 'unauthorized') {
    return 'accessBlocked';
  }

  if (access === 'denied' || access === 'notDetermined') {
    return 'needsAccess';
  }

  return adapter === 'poweredOff' || adapter === 'resetting' ? 'bluetoothOff' : 'ready';
}

export function accessCopyVariant(platform: string, version: number | string): AccessCopyVariant {
  if (platform === 'ios') {
    return 'iosBluetooth';
  }

  return Number(version) >= ANDROID_NEARBY_DEVICES_API ? 'nearbyDevices' : 'location';
}
