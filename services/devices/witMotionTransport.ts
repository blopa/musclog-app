import { type Permission, PermissionsAndroid, Platform } from 'react-native';

import { witMotionClient } from '@/modules/witmotion-ble';
import type {
  WitMotionAdapterState,
  WitMotionAuthorization,
  WitMotionLink,
} from '@/modules/witmotion-ble/src/types';
import {
  ANDROID_NEARBY_DEVICES_API,
  type BluetoothAccess,
} from '@/utils/devices/bluetoothReadiness';

import type { SensorTransport } from './types';

let androidBlocked = false;
const linkListeners = new Set<(link: WitMotionLink) => void>();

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

async function readAccess(): Promise<BluetoothAccess> {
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

async function requestAccess(): Promise<BluetoothAccess> {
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

function subscribeAdapter(callback: (state: WitMotionAdapterState) => void) {
  let last = witMotionClient.watchAdapter();
  const unsubscribe = witMotionClient.subscribe(() => {
    const next = witMotionClient.getSnapshot().bleState;
    if (next !== last) {
      last = next;
      callback(next);
    }
  });
  callback(last);
  return unsubscribe;
}

function failLink(attemptId: string, deviceId: string, error: unknown) {
  const link: WitMotionLink = {
    attemptId,
    deviceId,
    phase: null,
    end: {
      reason: 'failed',
      code: 'connectFailed',
      detail: error instanceof Error ? error.message : String(error),
    },
  };
  for (const listener of linkListeners) {
    listener(link);
  }
}

export const witMotionTransport: SensorTransport = {
  readAccess,
  requestAccess,
  requestEnableAdapter:
    Platform.OS === 'android' ? () => witMotionClient.requestEnableBluetooth() : undefined,
  readAdapter: () => witMotionClient.watchAdapter(),
  subscribeAdapter,
  startDiscovery({ timeoutMs, onUpdate, onError }) {
    let started = false;
    let stopped = false;
    const publish = () => {
      if (!started || stopped) {
        return;
      }

      const { discoveredDevices, scanError } = witMotionClient.getSnapshot();
      if (scanError) {
        stopped = true;
        onError(scanError.code);
        return;
      }

      onUpdate(
        discoveredDevices.map((device) => ({
          id: device.id,
          advertisedName: device.localName ?? device.name,
          rssi: device.rssi ?? null,
          lastSeenAt: device.lastSeenAt ?? Date.now(),
        }))
      );
    };

    const unsubscribe = witMotionClient.subscribe(publish);

    witMotionClient
      .startScan({ autoConnect: false, timeoutMs })
      .then((ok) => {
        if (stopped) {
          return;
        }

        if (!ok) {
          stopped = true;
          onError(witMotionClient.getSnapshot().scanError?.code ?? 'scanFailed');
          return;
        }

        started = true;
        publish();
      })
      .catch(() => {
        if (!stopped) {
          stopped = true;
          onError('scanFailed');
        }
      });

    return () => {
      stopped = true;
      unsubscribe();
      witMotionClient.stopScan();
    };
  },
  connect(deviceId, options) {
    witMotionClient
      .connect(deviceId, options)
      .catch((error: unknown) => failLink(options.attemptId, deviceId, error));
  },
  disconnect() {
    witMotionClient.disconnect().catch(() => undefined);
  },
  subscribeLink(callback) {
    linkListeners.add(callback);
    const unsubscribe = witMotionClient.onLink(callback);
    return () => {
      linkListeners.delete(callback);
      unsubscribe();
    };
  },
  subscribeData: (callback) => witMotionClient.onBatch(callback),
  async snapshot() {
    const state = await witMotionClient.readNativeState();
    return { attemptId: state?.link?.attemptId ?? null, phase: state?.link?.phase ?? null };
  },
};
