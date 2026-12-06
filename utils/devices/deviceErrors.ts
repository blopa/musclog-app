export type DeviceErrorCode =
  | 'accessBlocked'
  | 'accessDenied'
  | 'bluetoothOff'
  | 'connectFailed'
  | 'connectTimeout'
  | 'deviceNotFound'
  | 'linkLost'
  | 'notifyFailed'
  | 'scanFailed'
  | 'scanThrottled'
  | 'serviceNotFound'
  | 'turnedOff'
  | 'unsupported';

export type DeviceErrorCategory = 'fixYourself' | 'retry' | 'notSupported';

export const DEVICE_ERROR_CATEGORY: Record<DeviceErrorCode, DeviceErrorCategory> = {
  accessBlocked: 'fixYourself',
  accessDenied: 'fixYourself',
  bluetoothOff: 'fixYourself',
  connectFailed: 'retry',
  connectTimeout: 'retry',
  deviceNotFound: 'retry',
  linkLost: 'retry',
  notifyFailed: 'retry',
  scanFailed: 'retry',
  scanThrottled: 'retry',
  serviceNotFound: 'notSupported',
  turnedOff: 'retry',
  unsupported: 'notSupported',
};

export const ERRORS_NATIVE_DOES_NOT_REARM: ReadonlySet<DeviceErrorCode> = new Set([
  'accessDenied',
  'deviceNotFound',
  'serviceNotFound',
  'unsupported',
]);
