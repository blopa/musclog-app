import { type Permission, PermissionsAndroid, Platform } from 'react-native';

import { witMotionClient } from '@/modules/witmotion-ble';
import type { WitMotionAuthorization } from '@/modules/witmotion-ble/src/types';
import {
  ANDROID_NEARBY_DEVICES_API,
  type BluetoothAccess,
} from '@/utils/devices/bluetoothReadiness';

let androidBlocked = false;

function androidPermissions(): Permission[] {
  return Number(Platform.Version) >= ANDROID_NEARBY_DEVICES_API
    ? [
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
      ]
    : [PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION];
}

function iosAccess(authorization: WitMotionAuthorization | null): BluetoothAccess {
  switch (authorization) {
    case 'allowedAlways':
      return 'granted';
    case 'notDetermined':
      return 'notDetermined';
    case 'denied':
    case 'restricted':
      return 'blocked';
    case null:
      return 'unsupported';
  }
}

export async function readBluetoothAccess(): Promise<BluetoothAccess> {
  if (Platform.OS === 'ios') {
    return iosAccess(witMotionClient.authorization());
  }

  if (Platform.OS !== 'android') {
    return 'unsupported';
  }

  const checks = await Promise.all(
    androidPermissions().map((permission) => PermissionsAndroid.check(permission))
  );
  if (checks.every(Boolean)) {
    androidBlocked = false;
    return 'granted';
  }

  return androidBlocked ? 'blocked' : 'notDetermined';
}

export async function requestBluetoothAccess(): Promise<BluetoothAccess> {
  if (Platform.OS === 'ios') {
    return iosAccess(await witMotionClient.requestAuthorization());
  }

  if (Platform.OS !== 'android') {
    return 'unsupported';
  }

  const permissions = androidPermissions();
  const results = await PermissionsAndroid.requestMultiple(permissions);
  if (permissions.every((permission) => results[permission] === 'granted')) {
    androidBlocked = false;
    return 'granted';
  }

  androidBlocked = permissions.some((permission) => results[permission] === 'never_ask_again');
  return androidBlocked ? 'blocked' : 'denied';
}
