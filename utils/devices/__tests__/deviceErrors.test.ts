import type { WitMotionAdapterState, WitMotionErrorCode } from '@/modules/witmotion-ble/src/types';
import type { BluetoothAdapterState } from '@/utils/devices/bluetoothReadiness';
import {
  DEVICE_ERROR_CATEGORY,
  type DeviceErrorCode,
  ERRORS_NATIVE_DOES_NOT_REARM,
} from '@/utils/devices/deviceErrors';

type Equal<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

const adapterStatesMatch: Equal<BluetoothAdapterState, WitMotionAdapterState> = true;
const sensorCodesAreDeviceCodes: WitMotionErrorCode extends DeviceErrorCode ? true : false = true;

describe('neutral device error codes', () => {
  it('keeps the adapter state union in step with the WitMotion module', () => {
    expect(adapterStatesMatch).toBe(true);
  });

  it('covers every code the WitMotion module can report', () => {
    expect(sensorCodesAreDeviceCodes).toBe(true);
  });

  it('gives every code a category', () => {
    expect(Object.keys(DEVICE_ERROR_CATEGORY).sort()).toEqual([
      'accessBlocked',
      'accessDenied',
      'bluetoothOff',
      'connectFailed',
      'connectTimeout',
      'deviceNotFound',
      'linkLost',
      'notifyFailed',
      'scanFailed',
      'scanThrottled',
      'serviceNotFound',
      'turnedOff',
      'unsupported',
    ]);
  });

  it('only lists real codes among the ones native does not re-arm', () => {
    for (const code of ERRORS_NATIVE_DOES_NOT_REARM) {
      expect(DEVICE_ERROR_CATEGORY).toHaveProperty(code);
    }
  });
});
