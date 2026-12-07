import type { BluetoothAccess } from '@/utils/devices/bluetoothReadiness';
import { normalizeUuid } from '@/vendor/ble-scale-sync/shims/bleTypes';

import { ScaleRadioError } from './radioErrors';
import {
  QN_BROADCAST_SEQUENCE,
  QN_GATT_ADVERTISEMENT,
  QN_GATT_CHARACTERISTICS,
  QN_GATT_NOTIFICATIONS,
  UNSUPPORTED_ADVERTISEMENT,
} from './simulatedScaleData';
import type {
  GattSession,
  ScaleAdapterState,
  ScaleAdvertisement,
  ScaleConnectOptions,
  ScaleRadio,
  ScaleScanOptions,
} from './types';

export type SimulatedScaleScenario =
  'qnBroadcast' | 'qnGatt' | 'interrupted' | 'unsupported' | 'none' | 'bluetoothOff';

export const SIMULATED_SCALE_SCENARIOS: readonly SimulatedScaleScenario[] = [
  'qnBroadcast',
  'qnGatt',
  'interrupted',
  'unsupported',
  'none',
  'bluetoothOff',
];

export interface SimulatedGattWrite {
  characteristic: string;
  hex: string;
  withResponse: boolean;
}

export interface SimulatedScaleRadioOptions {
  scenario: SimulatedScaleScenario;
  timeScale?: number;
  onWrite?: (write: SimulatedGattWrite) => void;
}

const CONNECT_DELAY_MS = 200;
const INTERRUPT_AFTER_MS = 8000;
const UNSUPPORTED_INTERVAL_MS = 1000;
const GATT_BROADCAST_INTERVAL_MS = 1000;
const QN_COMPANY_ID = 0xffff;

function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16);
  }

  return bytes;
}

function advertisement(
  partial: Pick<ScaleAdvertisement, 'address' | 'localName' | 'serviceUuids'> &
    Partial<Pick<ScaleAdvertisement, 'manufacturerData'>>
): ScaleAdvertisement {
  return {
    address: partial.address,
    name: null,
    localName: partial.localName,
    rssi: -55,
    serviceUuids: partial.serviceUuids,
    manufacturerData: partial.manufacturerData ?? null,
    serviceData: [],
    rawScanRecord: null,
    seenAt: Date.now(),
  };
}

export function createSimulatedScaleRadio(options: SimulatedScaleRadioOptions): ScaleRadio {
  const { scenario, onWrite } = options;
  const timeScale = options.timeScale ?? 1;
  const scaled = (ms: number) => ms / timeScale;

  function scan(scanOptions: ScaleScanOptions): () => void {
    let stopped = false;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const later = (ms: number, action: () => void) => {
      const timer = setTimeout(() => {
        timers.delete(timer);
        if (!stopped) {
          action();
        }
      }, ms);
      timers.add(timer);
    };

    if (scenario === 'bluetoothOff') {
      later(0, () => scanOptions.onError('bluetoothOff'));
    } else if (scenario === 'qnBroadcast') {
      for (const frame of QN_BROADCAST_SEQUENCE) {
        later(scaled(frame.atMs), () =>
          scanOptions.onAdvertisement(
            advertisement({
              address: frame.address,
              localName: null,
              serviceUuids: [],
              manufacturerData: {
                companyId: QN_COMPANY_ID,
                data: Uint8Array.from(frame.data),
              },
            })
          )
        );
      }
    } else if (scenario === 'qnGatt' || scenario === 'interrupted') {
      const broadcast = () => {
        scanOptions.onAdvertisement(
          advertisement({
            address: QN_GATT_ADVERTISEMENT.address,
            localName: QN_GATT_ADVERTISEMENT.localName,
            serviceUuids: QN_GATT_ADVERTISEMENT.serviceUuids,
            manufacturerData: {
              companyId: QN_GATT_ADVERTISEMENT.companyId,
              data: Uint8Array.from(QN_GATT_ADVERTISEMENT.data),
            },
          })
        );
        later(scaled(GATT_BROADCAST_INTERVAL_MS), broadcast);
      };

      later(0, broadcast);
    } else if (scenario === 'unsupported') {
      const broadcast = () => {
        scanOptions.onAdvertisement(
          advertisement({
            address: UNSUPPORTED_ADVERTISEMENT.address,
            localName: UNSUPPORTED_ADVERTISEMENT.localName,
            serviceUuids: UNSUPPORTED_ADVERTISEMENT.serviceUuids,
          })
        );
        later(scaled(UNSUPPORTED_INTERVAL_MS), broadcast);
      };

      later(0, broadcast);
    }

    return () => {
      stopped = true;
      for (const timer of timers) {
        clearTimeout(timer);
      }

      timers.clear();
    };
  }

  function openSession(): GattSession {
    const listeners = new Map<string, (bytes: Uint8Array) => void>();
    const lostCallbacks = new Set<() => void>();
    const timers = new Set<ReturnType<typeof setTimeout>>();
    let open = true;
    let lost = false;

    const later = (ms: number, action: () => void) => {
      const timer = setTimeout(() => {
        timers.delete(timer);
        if (open && !lost) {
          action();
        }
      }, ms);
      timers.add(timer);
    };

    for (const notification of QN_GATT_NOTIFICATIONS) {
      later(scaled(notification.atMs), () => {
        listeners.get(normalizeUuid(notification.uuid))?.(hexToBytes(notification.hex));
      });
    }

    if (scenario === 'interrupted') {
      later(scaled(INTERRUPT_AFTER_MS), () => {
        lost = true;
        for (const timer of timers) {
          clearTimeout(timer);
        }

        timers.clear();
        for (const callback of [...lostCallbacks]) {
          callback();
        }
      });
    }

    return {
      characteristics: [...QN_GATT_CHARACTERISTICS],
      async read() {
        return new Uint8Array(0);
      },
      async write(characteristic, bytes, withResponse) {
        const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
        onWrite?.({ characteristic: normalizeUuid(characteristic), hex, withResponse });
      },
      async subscribe(characteristic, onData) {
        const key = normalizeUuid(characteristic);
        listeners.set(key, onData);

        return () => {
          if (listeners.get(key) === onData) {
            listeners.delete(key);
          }
        };
      },
      onLost(callback) {
        lostCallbacks.add(callback);

        return () => {
          lostCallbacks.delete(callback);
        };
      },
      async close() {
        open = false;
        for (const timer of timers) {
          clearTimeout(timer);
        }

        timers.clear();
        listeners.clear();
        lostCallbacks.clear();
      },
    };
  }

  return {
    async readAccess(): Promise<BluetoothAccess> {
      return 'granted';
    },
    async requestAccess(): Promise<BluetoothAccess> {
      return 'granted';
    },
    async readAdapter(): Promise<ScaleAdapterState> {
      return scenario === 'bluetoothOff' ? 'poweredOff' : 'poweredOn';
    },
    subscribeAdapter(callback) {
      callback(scenario === 'bluetoothOff' ? 'poweredOff' : 'poweredOn');

      return () => undefined;
    },
    scan,
    async connect(_address: string, connectOptions: ScaleConnectOptions): Promise<GattSession> {
      if (scenario === 'bluetoothOff') {
        throw new ScaleRadioError('bluetoothOff');
      }

      if (scenario !== 'qnGatt' && scenario !== 'interrupted') {
        throw new ScaleRadioError('deviceNotFound');
      }

      if (connectOptions.signal.aborted) {
        throw new ScaleRadioError('connectFailed', 'aborted');
      }

      return new Promise<GattSession>((resolve, reject) => {
        const onAbort = () => {
          clearTimeout(timer);
          reject(new ScaleRadioError('connectFailed', 'aborted'));
        };

        const timer = setTimeout(() => {
          connectOptions.signal.removeEventListener('abort', onAbort);
          resolve(openSession());
        }, scaled(CONNECT_DELAY_MS));
        connectOptions.signal.addEventListener('abort', onAbort, { once: true });
      });
    },
  };
}
