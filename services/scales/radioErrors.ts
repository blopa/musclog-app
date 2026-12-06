import { BleError, BleErrorCode } from 'react-native-ble-plx';

import type { DeviceErrorCode } from '@/utils/devices/deviceErrors';

export class ScaleRadioError extends Error {
  readonly code: DeviceErrorCode;

  constructor(code: DeviceErrorCode, detail?: string | null) {
    super(detail ? `${code}: ${detail}` : code);
    this.name = 'ScaleRadioError';
    this.code = code;
  }
}

const CODE_BY_BLE_ERROR: Partial<Record<BleErrorCode, DeviceErrorCode>> = {
  [BleErrorCode.BluetoothUnsupported]: 'unsupported',
  [BleErrorCode.BluetoothUnauthorized]: 'accessDenied',
  [BleErrorCode.BluetoothPoweredOff]: 'bluetoothOff',
  [BleErrorCode.ScanStartFailed]: 'scanFailed',
  [BleErrorCode.LocationServicesDisabled]: 'scanFailed',
  [BleErrorCode.OperationTimedOut]: 'connectTimeout',
  [BleErrorCode.DeviceConnectionFailed]: 'connectFailed',
  [BleErrorCode.DeviceNotFound]: 'deviceNotFound',
  [BleErrorCode.DeviceDisconnected]: 'linkLost',
  [BleErrorCode.DeviceNotConnected]: 'linkLost',
  [BleErrorCode.ServiceNotFound]: 'serviceNotFound',
  [BleErrorCode.CharacteristicNotifyChangeFailed]: 'notifyFailed',
};

export function deviceErrorCodeFor(error: unknown, fallback: DeviceErrorCode): DeviceErrorCode {
  if (error instanceof ScaleRadioError) {
    return error.code;
  }

  if (error instanceof BleError) {
    return CODE_BY_BLE_ERROR[error.errorCode] ?? fallback;
  }

  return fallback;
}

export function isCancelledByUs(error: unknown): boolean {
  return error instanceof BleError && error.errorCode === BleErrorCode.OperationCancelled;
}
