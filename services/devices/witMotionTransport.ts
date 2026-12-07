import { Platform } from 'react-native';

import { witMotionClient } from '@/modules/witmotion-ble';
import type { WitMotionAdapterState, WitMotionLink } from '@/modules/witmotion-ble/src/types';

import { readBluetoothAccess, requestBluetoothAccess } from './bluetoothAccess';
import type { SensorTransport } from './types';

const linkListeners = new Set<(link: WitMotionLink) => void>();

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
  readAccess: readBluetoothAccess,
  requestAccess: requestBluetoothAccess,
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
        if (stopped) {
          return;
        }

        stopped = true;
        onError('scanFailed');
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
