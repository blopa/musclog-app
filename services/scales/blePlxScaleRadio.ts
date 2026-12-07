import { Buffer } from 'buffer';
import { Platform } from 'react-native';
import {
  type BleError,
  BleManager,
  type Characteristic,
  type Device,
  ScanMode,
  State,
  type Subscription,
} from 'react-native-ble-plx';

import { readBluetoothAccess, requestBluetoothAccess } from '@/services/devices/bluetoothAccess';
import {
  deviceErrorCodeFor,
  isCancelledByUs,
  ScaleRadioError,
} from '@/services/scales/radioErrors';
import type {
  GattSession,
  ScaleAdapterState,
  ScaleAdvertisement,
  ScaleConnectOptions,
  ScaleRadio,
  ScaleScanOptions,
} from '@/services/scales/types';
import { normalizeBleUuid } from '@/utils/scales/bleUuid';

export const MANAGER_IDLE_MS = 60_000;

const ANDROID_REQUESTED_MTU = 247;

const ADAPTER_STATE: Record<State, ScaleAdapterState> = {
  [State.Unknown]: 'unknown',
  [State.Resetting]: 'resetting',
  [State.Unsupported]: 'unsupported',
  [State.Unauthorized]: 'unauthorized',
  [State.PoweredOff]: 'poweredOff',
  [State.PoweredOn]: 'poweredOn',
};

interface ManagerLease {
  manager: BleManager;
  release: () => void;
}

class ManagerHolder {
  private manager: BleManager | null = null;
  private leases = 0;
  private idleTimer: ReturnType<typeof setTimeout> | null = null;
  private destroying: Promise<void> | null = null;

  constructor(private readonly idleMs: number) {}

  async lease(): Promise<ManagerLease> {
    await this.destroying;
    this.clearIdleTimer();
    this.manager ??= new BleManager();
    this.leases += 1;
    let released = false;

    return {
      manager: this.manager,
      release: () => {
        if (released) {
          return;
        }

        released = true;
        this.leases -= 1;
        if (this.leases === 0) {
          this.idleTimer = setTimeout(() => {
            void this.destroy();
          }, this.idleMs);
        }
      },
    };
  }

  isAlive(): boolean {
    return this.manager !== null;
  }

  destroy(): Promise<void> {
    this.clearIdleTimer();
    const manager = this.manager;
    if (!manager || this.leases > 0) {
      return this.destroying ?? Promise.resolve();
    }

    this.manager = null;
    this.destroying = manager
      .destroy()
      .catch(() => undefined)
      .finally(() => {
        this.destroying = null;
      });

    return this.destroying;
  }

  private clearIdleTimer() {
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
  }
}

function toBytes(base64: string | null | undefined): Uint8Array {
  return base64 ? Uint8Array.from(Buffer.from(base64, 'base64')) : new Uint8Array(0);
}

function toBase64(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('base64');
}

export function advertisementFromDevice(device: Device, seenAt: number): ScaleAdvertisement {
  const manufacturer = toBytes(device.manufacturerData);
  const serviceData = Object.entries(device.serviceData ?? {}).map(([uuid, value]) => ({
    uuid: normalizeBleUuid(uuid),
    data: toBytes(value),
  }));

  return {
    address: device.id,
    name: device.name ?? null,
    localName: device.localName ?? null,
    rssi: device.rssi ?? null,
    serviceUuids: (device.serviceUUIDs ?? []).map(normalizeBleUuid),
    manufacturerData:
      manufacturer.length >= 2
        ? {
            companyId: manufacturer[0] | (manufacturer[1] << 8),
            data: manufacturer.slice(2),
          }
        : null,
    serviceData,
    rawScanRecord: device.rawScanRecord ? toBytes(device.rawScanRecord) : null,
    seenAt,
  };
}

interface CharacteristicRef {
  service: string;
  characteristic: string;
}

async function discoverCharacteristics(
  manager: BleManager,
  address: string
): Promise<Map<string, CharacteristicRef>> {
  await manager.discoverAllServicesAndCharacteristicsForDevice(address);
  const found = new Map<string, CharacteristicRef>();
  for (const service of await manager.servicesForDevice(address)) {
    for (const characteristic of await manager.characteristicsForDevice(address, service.uuid)) {
      const key = normalizeBleUuid(characteristic.uuid);
      if (!found.has(key)) {
        found.set(key, { service: service.uuid, characteristic: characteristic.uuid });
      }
    }
  }

  return found;
}

function openSession(
  manager: BleManager,
  address: string,
  refs: Map<string, CharacteristicRef>,
  release: () => void
): GattSession {
  const lostListeners = new Set<() => void>();
  const subscriptions = new Set<Subscription>();
  let closed = false;

  const announceLoss = () => {
    if (closed) {
      return;
    }

    for (const listener of [...lostListeners]) {
      listener();
    }
  };

  const disconnectSubscription = manager.onDeviceDisconnected(address, announceLoss);
  subscriptions.add(disconnectSubscription);

  const refFor = (characteristic: string): CharacteristicRef => {
    const ref = refs.get(normalizeBleUuid(characteristic));
    if (!ref) {
      throw new ScaleRadioError('serviceNotFound', characteristic);
    }

    return ref;
  };

  return {
    characteristics: [...refs.keys()],
    async read(characteristic) {
      const ref = refFor(characteristic);
      const result = await manager.readCharacteristicForDevice(
        address,
        ref.service,
        ref.characteristic
      );

      return toBytes(result.value);
    },
    async write(characteristic, bytes, withResponse) {
      const ref = refFor(characteristic);
      const value = toBase64(bytes);
      if (withResponse) {
        await manager.writeCharacteristicWithResponseForDevice(
          address,
          ref.service,
          ref.characteristic,
          value
        );
      } else {
        await manager.writeCharacteristicWithoutResponseForDevice(
          address,
          ref.service,
          ref.characteristic,
          value
        );
      }
    },
    async subscribe(characteristic, onData, onError) {
      const ref = refFor(characteristic);
      const subscription = manager.monitorCharacteristicForDevice(
        address,
        ref.service,
        ref.characteristic,
        (error: BleError | null, update: Characteristic | null) => {
          if (error) {
            if (isCancelledByUs(error)) {
              return;
            }

            if (onError) {
              onError(deviceErrorCodeFor(error, 'notifyFailed'));
            } else {
              announceLoss();
            }

            return;
          }

          if (update?.value) {
            onData(toBytes(update.value));
          }
        }
      );
      subscriptions.add(subscription);

      return () => {
        subscriptions.delete(subscription);
        subscription.remove();
      };
    },
    onLost(callback) {
      lostListeners.add(callback);

      return () => {
        lostListeners.delete(callback);
      };
    },
    async close() {
      if (closed) {
        return;
      }

      closed = true;
      lostListeners.clear();
      for (const subscription of subscriptions) {
        subscription.remove();
      }

      subscriptions.clear();
      await manager.cancelDeviceConnection(address).catch(() => undefined);
      release();
    },
  };
}

async function connectWithTimeout(
  manager: BleManager,
  address: string,
  options: ScaleConnectOptions
): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let onAbort: (() => void) | undefined;
  const guard = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new ScaleRadioError('connectTimeout')), options.timeoutMs);
    onAbort = () => reject(new ScaleRadioError('connectFailed', 'aborted'));
    if (options.signal.aborted) {
      onAbort();
    } else {
      options.signal.addEventListener('abort', onAbort, { once: true });
    }
  });

  try {
    await Promise.race([
      manager.connectToDevice(address, {
        autoConnect: false,
        timeout: options.timeoutMs,
        ...(Platform.OS === 'android' ? { requestMTU: ANDROID_REQUESTED_MTU } : {}),
      }),
      guard,
    ]);
  } finally {
    clearTimeout(timer);
    if (onAbort) {
      options.signal.removeEventListener('abort', onAbort);
    }
  }
}

export interface BlePlxScaleRadio extends ScaleRadio {
  isManagerAlive(): boolean;
  destroyManager(): Promise<void>;
}

export function createBlePlxScaleRadio(idleMs: number = MANAGER_IDLE_MS): BlePlxScaleRadio {
  const holder = new ManagerHolder(idleMs);

  return {
    readAccess: readBluetoothAccess,
    requestAccess: requestBluetoothAccess,
    isManagerAlive: () => holder.isAlive(),
    destroyManager: () => holder.destroy(),

    async readAdapter() {
      const lease = await holder.lease();
      try {
        return ADAPTER_STATE[await lease.manager.state()];
      } finally {
        lease.release();
      }
    },

    subscribeAdapter(callback) {
      let stopped = false;
      let cleanup: (() => void) | null = null;
      holder
        .lease()
        .then((lease) => {
          if (stopped) {
            lease.release();
            return;
          }

          const subscription = lease.manager.onStateChange(
            (state) => callback(ADAPTER_STATE[state]),
            true
          );
          cleanup = () => {
            subscription.remove();
            lease.release();
          };
        })
        .catch(() => callback('unknown'));

      return () => {
        stopped = true;
        cleanup?.();
        cleanup = null;
      };
    },

    scan(options: ScaleScanOptions) {
      let stopped = false;
      let release: (() => void) | null = null;
      let manager: BleManager | null = null;

      const stop = () => {
        if (stopped) {
          return;
        }

        stopped = true;
        manager?.stopDeviceScan().catch(() => undefined);
        release?.();
        release = null;
      };

      holder
        .lease()
        .then(async (lease) => {
          if (stopped) {
            lease.release();
            return;
          }

          manager = lease.manager;
          release = lease.release;
          await lease.manager.startDeviceScan(
            options.serviceUuids,
            { allowDuplicates: true, scanMode: ScanMode.LowLatency },
            (error, device) => {
              if (stopped) {
                return;
              }

              if (error) {
                stop();
                options.onError(deviceErrorCodeFor(error, 'scanFailed'));
                return;
              }

              if (device) {
                options.onAdvertisement(advertisementFromDevice(device, Date.now()));
              }
            }
          );
        })
        .catch((error: unknown) => {
          if (!stopped) {
            stop();
            options.onError(deviceErrorCodeFor(error, 'scanFailed'));
          }
        });

      return stop;
    },

    async connect(address, options) {
      const lease = await holder.lease();
      try {
        await connectWithTimeout(lease.manager, address, options);
        const refs = await discoverCharacteristics(lease.manager, address);

        return openSession(lease.manager, address, refs, lease.release);
      } catch (error) {
        await lease.manager.cancelDeviceConnection(address).catch(() => undefined);
        lease.release();
        throw error instanceof ScaleRadioError
          ? error
          : new ScaleRadioError(
              deviceErrorCodeFor(error, 'connectFailed'),
              error instanceof Error ? error.message : String(error)
            );
      }
    },
  };
}

export const blePlxScaleRadio = createBlePlxScaleRadio();
