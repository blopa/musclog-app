import { Buffer } from 'buffer';

import type { ScaleAdvertisement, ScaleRadio } from '@/services/scales/types';
import { normalizeUuid } from '@/vendor/ble-scale-sync/shims/bleTypes';
import type { BleChar, BleDevice } from '@/vendor/ble-scale-sync/src/ble/session/ports';
import {
  type RawReading,
  waitForRawReading,
  withAbandonmentCleanup,
} from '@/vendor/ble-scale-sync/src/ble/shared';
import type {
  BleDeviceInfo,
  ScaleAdapter,
  UserProfile,
} from '@/vendor/ble-scale-sync/src/interfaces/scale-adapter';

export interface LiveReadProfile {
  heightCm: number;
  age: number;
  sex: 'male' | 'female';
  lastKnownWeightKg?: number;
}

export type LiveReadEvent =
  | { kind: 'info'; message: string }
  | { kind: 'tx'; uuid: string; hex: string; withResponse: boolean }
  | { kind: 'rx'; uuid: string; hex: string }
  | { kind: 'live'; weightKg: number; impedanceOhm: number | null };

export interface LiveReadOptions {
  radio: ScaleRadio;
  advertisement: ScaleAdvertisement;
  adapters: readonly ScaleAdapter[];
  profile: LiveReadProfile;
  connectTimeoutMs: number;
  idleTimeoutMs: number;
  signal: AbortSignal;
  onEvent: (event: LiveReadEvent) => void;
}

export interface LiveReadResult {
  adapterName: string;
  weightKg: number;
  impedanceOhm: number;
  historyCount: number;
  metrics: Record<string, number | string | boolean | null>;
}

export type LiveReadFailure = 'noAdapter' | 'cancelled' | 'idleTimeout';

export class LiveReadError extends Error {
  constructor(
    readonly reason: LiveReadFailure,
    detail?: string
  ) {
    super(detail ? `${reason}: ${detail}` : reason);
    this.name = 'LiveReadError';
  }
}

function toDeviceInfo(advertisement: ScaleAdvertisement): BleDeviceInfo {
  return {
    localName: advertisement.localName ?? advertisement.name ?? '',
    address: advertisement.address,
    serviceUuids: advertisement.serviceUuids,
    manufacturerData: advertisement.manufacturerData
      ? {
          id: advertisement.manufacturerData.companyId,
          data: Buffer.from(advertisement.manufacturerData.data),
        }
      : undefined,
    serviceData: advertisement.serviceData.map(({ uuid, data }) => ({
      uuid,
      data: Buffer.from(data),
    })),
  };
}

export function matchAdapter(
  advertisement: ScaleAdvertisement,
  adapters: readonly ScaleAdapter[]
): ScaleAdapter | null {
  const info = toDeviceInfo(advertisement);

  return adapters.find((adapter) => adapter.matches(info)) ?? null;
}

function flattenMetrics(composition: object): Record<string, number | string | boolean | null> {
  const metrics: Record<string, number | string | boolean | null> = {};
  for (const [key, value] of Object.entries(composition)) {
    if (
      value === null ||
      typeof value === 'number' ||
      typeof value === 'string' ||
      typeof value === 'boolean'
    ) {
      metrics[key] = value;
    }
  }

  return metrics;
}

export async function runLiveRead(options: LiveReadOptions): Promise<LiveReadResult> {
  const { advertisement, adapters, profile, signal, onEvent } = options;
  const adapter = matchAdapter(advertisement, adapters);
  if (!adapter) {
    throw new LiveReadError('noAdapter');
  }

  const session = await options.radio.connect(advertisement.address, {
    timeoutMs: options.connectTimeoutMs,
    signal,
  });

  let idleTimer: ReturnType<typeof setTimeout> | undefined;
  try {
    const info = toDeviceInfo(advertisement);
    const matchesAfterDiscovery = adapter.matches({
      ...info,
      characteristicUuids: session.characteristics,
    });
    onEvent({
      kind: 'info',
      message: `characteristics ${session.characteristics.join(',')}; ${adapter.name} ${matchesAfterDiscovery ? 'still matches' : 'no longer matches'} after discovery`,
    });

    let disconnectCallback: (() => void) | null = null;
    let disconnected = false;
    const device: BleDevice = {
      onDisconnect(callback) {
        disconnectCallback = callback;
        session.onLost(() => device.fireDisconnect());
      },
      fireDisconnect() {
        if (disconnected) {
          return;
        }

        disconnected = true;
        disconnectCallback?.();
      },
    };

    const charMap = new Map<string, BleChar>();
    for (const characteristic of session.characteristics) {
      const uuid = normalizeUuid(characteristic);
      charMap.set(uuid, {
        subscribe: async (onData) => {
          const unsubscribe = await session.subscribe(
            characteristic,
            (bytes) => {
              const data = Buffer.from(bytes);
              onEvent({ kind: 'rx', uuid, hex: data.toString('hex') });
              onData(data);
            },
            (code) => {
              onEvent({ kind: 'info', message: `notify error ${code} on ${uuid}` });
              device.fireDisconnect();
            }
          );
          let active = true;

          return () => {
            if (!active) {
              return;
            }

            active = false;
            unsubscribe();
          };
        },
        write: async (data, withResponse) => {
          onEvent({ kind: 'tx', uuid, hex: data.toString('hex'), withResponse });
          await session.write(characteristic, Uint8Array.from(data), withResponse);
        },
        read: async () => Buffer.from(await session.read(characteristic)),
      });
    }

    const deviceName = advertisement.localName || advertisement.name || undefined;
    const manufacturer = advertisement.manufacturerData;
    const reading: RawReading = await withAbandonmentCleanup(
      device,
      () =>
        new Promise<RawReading>((resolve, reject) => {
          let settled = false;
          const onAbort = () => end(() => reject(new LiveReadError('cancelled')));
          const end = (action: () => void) => {
            if (settled) {
              return;
            }

            settled = true;
            clearTimeout(idleTimer);
            signal.removeEventListener('abort', onAbort);
            action();
          };

          const armIdle = (minIdleMs?: number) => {
            if (settled) {
              return;
            }

            clearTimeout(idleTimer);
            idleTimer = setTimeout(
              () => end(() => reject(new LiveReadError('idleTimeout'))),
              Math.max(options.idleTimeoutMs, minIdleMs ?? 0)
            );
          };

          if (signal.aborted) {
            onAbort();
            return;
          }

          signal.addEventListener('abort', onAbort, { once: true });
          armIdle();

          waitForRawReading({
            charMap,
            device,
            adapter,
            profile: userProfile(profile),
            address: advertisement.address,
            scaleAuth: undefined,
            deviceName,
            manufacturerData: manufacturer
              ? { id: manufacturer.companyId, data: Buffer.from(manufacturer.data) }
              : undefined,
            onLiveData: (live) =>
              onEvent({
                kind: 'live',
                weightKg: live.weight,
                impedanceOhm: live.impedance > 0 ? live.impedance : null,
              }),
            onActivity: armIdle,
          }).then(
            (raw) => end(() => resolve(raw)),
            (error: unknown) => end(() => reject(error))
          );
        }),
      signal
    );

    return {
      adapterName: adapter.name,
      weightKg: reading.reading.weight,
      impedanceOhm: reading.reading.impedance,
      historyCount: reading.history?.length ?? 0,
      metrics: flattenMetrics(adapter.computeMetrics(reading.reading, userProfile(profile))),
    };
  } finally {
    clearTimeout(idleTimer);
    await session.close();
  }
}

function userProfile(profile: LiveReadProfile): UserProfile {
  return {
    height: profile.heightCm,
    age: profile.age,
    gender: profile.sex,
    isAthlete: false,
    ...(profile.lastKnownWeightKg !== undefined
      ? { lastKnownWeight: profile.lastKnownWeightKg }
      : {}),
  };
}
