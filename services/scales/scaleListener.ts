import { AppState } from 'react-native';

import { type RadioArbiter, radioArbiter, type RadioLease } from '@/services/devices/radioArbiter';
import {
  LiveReadError,
  type LiveReadEvent,
  type LiveReadProfile,
  type LiveReadResult,
  matchAdapter,
  runLiveRead,
} from '@/services/scales/liveSession';
import { ScaleRadioError } from '@/services/scales/radioErrors';
import type { ScaleAdvertisement, ScaleRadio } from '@/services/scales/types';
import { nutritionRules } from '@/utils/rules/nutrition';
import {
  BODY_MEASUREMENT_FAMILIES,
  BROADCAST_ADAPTER_NAMES,
  broadcastInputFrom,
  decodeBroadcast,
  decodeBroadcastBodyMeasurement,
} from '@/utils/scales/broadcast/decodeBroadcast';
import type { BroadcastFamily, BroadcastReading } from '@/utils/scales/broadcast/types';
import {
  createWeighInTracker,
  type WeighInEvent,
  type WeighInTracker,
} from '@/utils/scales/broadcastWeighIn';
import {
  type BroadcastBody,
  finalFromBroadcast,
  finalFromLiveRead,
  inputFromBroadcastEvent,
} from '@/utils/scales/finalWeighIn';
import type { WeighInErrorCode } from '@/utils/scales/types';
import {
  INITIAL_WEIGH_IN,
  type WeighInInput,
  weighInReducer,
  type WeighInState,
} from '@/utils/scales/weighInMachine';
import type { ScaleAdapter } from '@/vendor/ble-scale-sync/src/interfaces/scale-adapter';

export const LISTENER_CONNECT_TIMEOUT_MS = 15_000;
export const LISTENER_IDLE_TIMEOUT_MS = 45_000;

interface HeldFinal {
  family: BroadcastFamily;
  weightKg: number;
  measuredAt: number;
  timer: ReturnType<typeof setTimeout>;
}

export type ListenerStopReason =
  'requested' | 'background' | 'preempted' | 'blocked' | 'completed' | 'failed';

export type ScaleListenerEvent =
  | { type: 'listening' }
  | { type: 'connecting'; address: string }
  | { type: 'blocked'; code: WeighInErrorCode }
  | { type: 'advertisement'; advertisement: ScaleAdvertisement; adapterName: string | null }
  | { type: 'gatt'; address: string; event: LiveReadEvent }
  | { type: 'result'; address: string; result: LiveReadResult }
  | { type: 'weighIn'; address: string; adapter: string; state: WeighInState }
  | { type: 'stopped'; reason: ListenerStopReason };

export interface ScaleListenerOptions {
  radio: ScaleRadio;
  adapters: readonly ScaleAdapter[];
  addresses: readonly string[] | null;
  profile: LiveReadProfile | null;
  trained?: boolean;
  onEvent: (event: ScaleListenerEvent) => void;
  arbiter?: RadioArbiter;
  now?: () => number;
  connectTimeoutMs?: number;
  idleTimeoutMs?: number;
}

export interface ScaleListenerHandle {
  stop: () => void;
}

function failureCode(error: unknown): WeighInErrorCode | null {
  if (error instanceof LiveReadError) {
    switch (error.reason) {
      case 'cancelled':
        return null;
      case 'noAdapter':
        return 'unsupportedScale';
      case 'idleTimeout':
        return 'interrupted';
    }
  }

  return error instanceof ScaleRadioError ? error.code : 'interrupted';
}

function startFailure(access: Awaited<ReturnType<ScaleRadio['readAccess']>>): WeighInErrorCode {
  if (access === 'blocked') {
    return 'accessBlocked';
  }

  return access === 'unsupported' ? 'unsupported' : 'accessDenied';
}

const ADAPTER_BLOCK: Record<
  Awaited<ReturnType<ScaleRadio['readAdapter']>>,
  WeighInErrorCode | null
> = {
  unknown: null,
  resetting: null,
  poweredOn: null,
  poweredOff: 'bluetoothOff',
  unauthorized: 'accessBlocked',
  unsupported: 'unsupported',
};

export function startScaleListener(options: ScaleListenerOptions): ScaleListenerHandle {
  const arbiter = options.arbiter ?? radioArbiter;
  const now = options.now ?? Date.now;
  const controller = new AbortController();
  const trackers = new Map<string, WeighInTracker>();
  const states = new Map<string, WeighInState>();
  const heldFinals = new Map<string, HeldFinal>();
  let stopScan: (() => void) | null = null;
  let lease: RadioLease | null = null;
  let ended = false;
  let gattStarted = false;

  const emit = (event: ScaleListenerEvent) => {
    if (!ended) {
      options.onEvent(event);
    }
  };

  const finish = (reason: ListenerStopReason) => {
    if (ended) {
      return;
    }

    ended = true;
    for (const held of heldFinals.values()) {
      clearTimeout(held.timer);
    }

    heldFinals.clear();
    stopScan?.();
    stopScan = null;
    lease?.release();
    lease = null;
    appState.remove();
    controller.abort();
    options.onEvent({ type: 'stopped', reason });
  };

  const block = (code: WeighInErrorCode) => {
    emit({ type: 'blocked', code });
    finish('blocked');
  };

  const appState = AppState.addEventListener('change', (next) => {
    if (next !== 'active') {
      finish('background');
    }
  });

  const apply = (address: string, adapter: string, input: WeighInInput) => {
    const previous = states.get(address) ?? INITIAL_WEIGH_IN;
    const next = weighInReducer(previous, input);
    states.set(address, next);
    if (next !== previous) {
      emit({ type: 'weighIn', address, adapter, state: next });
    }
  };

  const bodyFor = (): BroadcastBody | null => {
    const profile = options.profile;
    if (!profile) {
      return null;
    }

    return { heightCm: profile.heightCm, sex: profile.sex, trained: options.trained ?? false };
  };

  const settleHeld = (address: string, impedanceOhm: number | null) => {
    const held = heldFinals.get(address);
    if (!held) {
      return;
    }

    clearTimeout(held.timer);
    heldFinals.delete(address);
    apply(address, BROADCAST_ADAPTER_NAMES[held.family], {
      type: 'final',
      reading: finalFromBroadcast({
        family: held.family,
        weightKg: held.weightKg,
        measuredAt: held.measuredAt,
        impedanceOhm,
        body: bodyFor(),
      }),
    });
  };

  const routeBroadcast = (address: string, reading: BroadcastReading) => {
    let tracker = trackers.get(address);
    if (!tracker) {
      tracker = createWeighInTracker(nutritionRules.scale.stability);
      trackers.set(address, tracker);
    }

    const event: WeighInEvent | null = tracker.push(
      { weightKg: reading.weightKg, stable: reading.stable },
      now()
    );
    if (!event) {
      return;
    }

    if (event.kind === 'idle') {
      settleHeld(address, null);
    }

    if (event.kind === 'final' && BODY_MEASUREMENT_FAMILIES.includes(reading.family)) {
      const measuredAt = now();
      const earlier = heldFinals.get(address);
      if (earlier) {
        clearTimeout(earlier.timer);
      }

      heldFinals.set(address, {
        family: reading.family,
        weightKg: event.weightKg,
        measuredAt,
        timer: setTimeout(
          () => settleHeld(address, null),
          nutritionRules.scale.stability.bodyMeasurementPatienceMs
        ),
      });
      apply(address, BROADCAST_ADAPTER_NAMES[reading.family], {
        type: 'live',
        weightKg: event.weightKg,
      });

      return;
    }

    apply(
      address,
      BROADCAST_ADAPTER_NAMES[reading.family],
      inputFromBroadcastEvent(event, {
        family: reading.family,
        measuredAt: now(),
        body: bodyFor(),
      })
    );
  };

  const startGatt = (
    advertisement: ScaleAdvertisement,
    adapterName: string,
    profile: LiveReadProfile
  ) => {
    gattStarted = true;
    stopScan?.();
    stopScan = null;
    lease?.release();
    lease = null;
    const { address } = advertisement;
    emit({ type: 'connecting', address });
    runLiveRead({
      radio: options.radio,
      advertisement,
      adapters: options.adapters,
      profile,
      connectTimeoutMs: options.connectTimeoutMs ?? LISTENER_CONNECT_TIMEOUT_MS,
      idleTimeoutMs: options.idleTimeoutMs ?? LISTENER_IDLE_TIMEOUT_MS,
      signal: controller.signal,
      onEvent: (event) => {
        emit({ type: 'gatt', address, event });
        if (event.kind === 'live') {
          apply(address, adapterName, {
            type: 'live',
            weightKg: event.weightKg,
            impedanceOhm: event.impedanceOhm,
          });
        }
      },
    }).then(
      (result) => {
        emit({ type: 'result', address, result });
        apply(address, result.adapterName, {
          type: 'final',
          reading: finalFromLiveRead(result, now()),
        });
        finish('completed');
      },
      (error: unknown) => {
        const code = failureCode(error);
        if (code) {
          apply(address, adapterName, { type: 'error', code });
          finish('failed');
        }
      }
    );
  };

  const handleAdvertisement = (advertisement: ScaleAdvertisement) => {
    const adapterName = matchAdapter(advertisement, options.adapters)?.name ?? null;
    emit({ type: 'advertisement', advertisement, adapterName });
    if (options.addresses && !options.addresses.includes(advertisement.address)) {
      return;
    }

    const input = broadcastInputFrom(advertisement);
    const bodyMeasurement = decodeBroadcastBodyMeasurement(input);
    if (bodyMeasurement) {
      settleHeld(advertisement.address, bodyMeasurement.ohms);
      return;
    }

    const broadcast = decodeBroadcast(input);
    if (broadcast) {
      routeBroadcast(advertisement.address, broadcast);
      return;
    }

    if (adapterName && options.profile && !gattStarted) {
      startGatt(advertisement, adapterName, options.profile);
    }
  };

  const begin = async () => {
    const access = await options.radio.readAccess();
    if (ended) {
      return;
    }

    if (access !== 'granted') {
      block(startFailure(access));
      return;
    }

    const adapterBlock = ADAPTER_BLOCK[await options.radio.readAdapter()];
    if (ended) {
      return;
    }

    if (adapterBlock) {
      block(adapterBlock);
      return;
    }

    const claim = arbiter.claimScan('scaleScan', { onPreempted: () => finish('preempted') });
    if (!claim.ok) {
      block(claim.reason === 'busy' ? 'radioBusy' : 'scanThrottled');
      return;
    }

    lease = claim;
    stopScan = options.radio.scan({
      serviceUuids: null,
      onAdvertisement: handleAdvertisement,
      onError: (code) => {
        emit({ type: 'blocked', code });
        finish('failed');
      },
    });
    emit({ type: 'listening' });
  };

  begin().catch(() => block('scanFailed'));

  return { stop: () => finish('requested') };
}
