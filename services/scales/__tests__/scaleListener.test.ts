jest.mock('buffer', () => jest.requireActual('buffer/'));
jest.mock('react-native-ble-plx', () => ({
  BleError: class BleError extends Error {},
  BleErrorCode: {},
}));

import { AppState } from 'react-native';

import { createRadioArbiter } from '@/services/devices/radioArbiter';
import { createScaleAdapters } from '@/services/scales/adapterRegistry';
import {
  type ScaleListenerEvent,
  type ScaleListenerOptions,
  startScaleListener,
} from '@/services/scales/scaleListener';
import {
  createSimulatedScaleRadio,
  type SimulatedScaleScenario,
} from '@/services/scales/simulatedScaleRadio';
import type { ScaleRadio } from '@/services/scales/types';
import type { WeighInState } from '@/utils/scales/weighInMachine';

import fixtureFrames from '../../../utils/scales/__tests__/fixtures/qnBroadcastFrames.json';

const DO_NOT_FAKE = [
  'nextTick',
  'queueMicrotask',
  'performance',
  'hrtime',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'requestIdleCallback',
  'cancelIdleCallback',
] as const;
const BROADCAST_SPAN_MS = 11_687;
const GATT_SPAN_MS = 100_000;
const NOW = 1_700_000_000_000;
const PROFILE = { heightCm: 180, age: 40, sex: 'male' as const, lastKnownWeightKg: 78 };

function setup(
  scenario: SimulatedScaleScenario,
  overrides: Partial<ScaleListenerOptions> = {},
  radio: ScaleRadio = createSimulatedScaleRadio({ scenario })
) {
  const events: ScaleListenerEvent[] = [];
  const arbiter = createRadioArbiter();
  const handle = startScaleListener({
    radio,
    adapters: createScaleAdapters(),
    addresses: null,
    profile: null,
    onEvent: (event) => events.push(event),
    arbiter,
    now: () => NOW,
    idleTimeoutMs: 120_000,
    ...overrides,
  });

  return { events, handle, arbiter, radio };
}

const states = (events: ScaleListenerEvent[]): WeighInState[] =>
  events.flatMap((event) => (event.type === 'weighIn' ? [event.state] : []));

const types = (events: ScaleListenerEvent[]) => events.map((event) => event.type);

describe('startScaleListener', () => {
  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: [...DO_NOT_FAKE] });
    jest.spyOn(Date.prototype, 'getTimezoneOffset').mockReturnValue(0);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  describe('a broadcast-only scale', () => {
    it('reads the weigh-in from advertisements alone: live, then one final at the locked weight', async () => {
      const { events, handle, arbiter } = setup('qnBroadcast');

      await jest.advanceTimersByTimeAsync(BROADCAST_SPAN_MS + 1_000);

      const seen = states(events);
      expect(seen.some((state) => state.kind === 'live')).toBe(true);
      const finals = seen.filter((state) => state.kind === 'final');
      expect(finals).toHaveLength(1);
      expect(finals[0]).toMatchObject({
        kind: 'final',
        reading: {
          adapter: 'QN Scale',
          weightKg: 7.8,
          measuredAt: NOW,
          impedanceOhm: null,
          composition: {},
        },
      });
      expect(arbiter.activeOwner()).toBe('scaleScan');

      handle.stop();
      expect(arbiter.activeOwner()).toBeNull();
    });

    it('never connects to a broadcast scale, even when a profile is given', async () => {
      const radio = createSimulatedScaleRadio({ scenario: 'qnBroadcast' });
      const connect = jest.spyOn(radio, 'connect');
      const { events, handle } = setup('qnBroadcast', { profile: PROFILE }, radio);

      await jest.advanceTimersByTimeAsync(BROADCAST_SPAN_MS + 1_000);
      handle.stop();

      expect(connect).not.toHaveBeenCalled();
      expect(types(events)).not.toContain('connecting');
    });

    it('goes back to idle when the scale reads zero after a lock, and reads the next weigh-in again', async () => {
      const frames = (hex: string) => Uint8Array.from(Buffer.from(hex, 'hex'));
      const ramp = frames(fixtureFrames.idleAndRamp[10].dataHex);
      const locked = frames(fixtureFrames.lockSequence[9].dataHex);
      const empty = frames(fixtureFrames.idleAndRamp[0].dataHex);
      const radio = createSimulatedScaleRadio({ scenario: 'qnBroadcast' });
      jest.spyOn(radio, 'scan').mockImplementation(({ onAdvertisement }) => {
        [ramp, locked, empty, ramp, locked].forEach((data, index) => {
          setTimeout(
            () =>
              onAdvertisement({
                address: 'ED:67:39:4A:B7:6B',
                name: null,
                localName: null,
                rssi: -50,
                serviceUuids: [],
                manufacturerData: { companyId: 0xffff, data },
                serviceData: [],
                rawScanRecord: null,
                seenAt: 0,
              }),
            index * 100
          );
        });

        return () => undefined;
      });
      const { events, handle } = setup('qnBroadcast', {}, radio);

      await jest.advanceTimersByTimeAsync(1_000);
      handle.stop();

      expect(states(events).map((state) => state.kind)).toEqual([
        'live',
        'final',
        'idle',
        'live',
        'final',
      ]);
    });

    it('lists every advertisement but only reads the addresses it was asked for', async () => {
      const { events, handle } = setup('qnBroadcast', { addresses: ['00:00:00:00:00:00'] });

      await jest.advanceTimersByTimeAsync(BROADCAST_SPAN_MS + 1_000);
      handle.stop();

      expect(types(events)).toContain('advertisement');
      expect(states(events)).toEqual([]);
    });
  });

  describe('a scale that accepts a connection', () => {
    it('reads the vendored session through the radio and finishes with the captured weight', async () => {
      const { events, arbiter } = setup('qnGatt', { profile: PROFILE });

      await jest.advanceTimersByTimeAsync(GATT_SPAN_MS);

      expect(types(events)).toEqual(expect.arrayContaining(['listening', 'connecting', 'gatt']));
      const final = states(events).find((state) => state.kind === 'final');
      expect(final).toMatchObject({
        kind: 'final',
        reading: { adapter: 'QN Scale', weightKg: 77.95, impedanceOhm: null, measuredAt: NOW },
      });
      expect(events.at(-1)).toEqual({ type: 'stopped', reason: 'completed' });
      expect(arbiter.activeOwner()).toBeNull();
    });

    it('hands the full session result to the caller before the final weigh-in', async () => {
      const { events } = setup('qnGatt', { profile: PROFILE });

      await jest.advanceTimersByTimeAsync(GATT_SPAN_MS);

      const resultIndex = events.findIndex((event) => event.type === 'result');
      const finalIndex = events.findIndex(
        (event) => event.type === 'weighIn' && event.state.kind === 'final'
      );
      expect(events[resultIndex]).toMatchObject({
        type: 'result',
        result: { adapterName: 'QN Scale', weightKg: 77.95 },
      });
      expect(resultIndex).toBeGreaterThan(-1);
      expect(resultIndex).toBeLessThan(finalIndex);
    });

    it('reports the advertisement but never connects without a profile', async () => {
      const radio = createSimulatedScaleRadio({ scenario: 'qnGatt' });
      const connect = jest.spyOn(radio, 'connect');
      const { events, handle } = setup('qnGatt', { profile: null }, radio);

      await jest.advanceTimersByTimeAsync(3_000);
      handle.stop();

      expect(connect).not.toHaveBeenCalled();
      expect(events).toContainEqual(
        expect.objectContaining({ type: 'advertisement', adapterName: 'QN Scale' })
      );
    });

    it('ends in an error and a failed stop when the link drops mid weigh-in', async () => {
      const { events, arbiter } = setup('interrupted', { profile: PROFILE });

      await jest.advanceTimersByTimeAsync(GATT_SPAN_MS);

      const last = states(events).at(-1);
      expect(last).toEqual({ kind: 'error', code: 'interrupted' });
      expect(events.at(-1)).toEqual({ type: 'stopped', reason: 'failed' });
      expect(arbiter.activeOwner()).toBeNull();
    });
  });

  describe('a device no adapter reads', () => {
    it('shows it without an adapter name and starts nothing', async () => {
      const radio = createSimulatedScaleRadio({ scenario: 'unsupported' });
      const connect = jest.spyOn(radio, 'connect');
      const { events, handle } = setup('unsupported', { profile: PROFILE }, radio);

      await jest.advanceTimersByTimeAsync(3_000);
      handle.stop();

      expect(events).toContainEqual(
        expect.objectContaining({ type: 'advertisement', adapterName: null })
      );
      expect(connect).not.toHaveBeenCalled();
      expect(states(events)).toEqual([]);
    });
  });

  describe('when it cannot start', () => {
    it('is blocked, and scans nothing, without Bluetooth access', async () => {
      const radio = createSimulatedScaleRadio({ scenario: 'qnBroadcast' });
      jest.spyOn(radio, 'readAccess').mockResolvedValue('denied');
      const scan = jest.spyOn(radio, 'scan');
      const requestAccess = jest.spyOn(radio, 'requestAccess');
      const { events, arbiter } = setup('qnBroadcast', {}, radio);

      await jest.advanceTimersByTimeAsync(0);

      expect(events).toEqual([
        { type: 'blocked', code: 'accessDenied' },
        { type: 'stopped', reason: 'blocked' },
      ]);
      expect(scan).not.toHaveBeenCalled();
      expect(requestAccess).not.toHaveBeenCalled();
      expect(arbiter.activeOwner()).toBeNull();
    });

    it.each([
      ['blocked', 'accessBlocked'],
      ['unsupported', 'unsupported'],
      ['notDetermined', 'accessDenied'],
    ] as const)('maps access %s to %s', async (access, code) => {
      const radio = createSimulatedScaleRadio({ scenario: 'qnBroadcast' });
      jest.spyOn(radio, 'readAccess').mockResolvedValue(access);
      const { events } = setup('qnBroadcast', {}, radio);

      await jest.advanceTimersByTimeAsync(0);

      expect(events[0]).toEqual({ type: 'blocked', code });
    });

    it('is blocked when Bluetooth is off', async () => {
      const { events } = setup('bluetoothOff');

      await jest.advanceTimersByTimeAsync(0);

      expect(events).toEqual([
        { type: 'blocked', code: 'bluetoothOff' },
        { type: 'stopped', reason: 'blocked' },
      ]);
    });

    it('is blocked as busy while a sensor setup scan owns the radio', async () => {
      const arbiter = createRadioArbiter();
      arbiter.claimScan('sensorDiscovery');
      const { events } = setup('qnBroadcast', { arbiter });

      await jest.advanceTimersByTimeAsync(0);

      expect(events[0]).toEqual({ type: 'blocked', code: 'radioBusy' });
    });

    it('is blocked as throttled when the scan budget is spent', async () => {
      const arbiter = createRadioArbiter();
      for (let index = 0; index < 5; index += 1) {
        arbiter.claimScan('sensorDiscovery').release();
      }
      const { events } = setup('qnBroadcast', { arbiter });

      await jest.advanceTimersByTimeAsync(0);

      expect(events[0]).toEqual({ type: 'blocked', code: 'scanThrottled' });
    });

    it('turns a scan failure into a blocked event and a failed stop', async () => {
      const radio = createSimulatedScaleRadio({ scenario: 'qnBroadcast' });
      jest.spyOn(radio, 'scan').mockImplementation(({ onError }) => {
        setTimeout(() => onError('scanFailed'), 0);

        return () => undefined;
      });
      const { events, arbiter } = setup('qnBroadcast', {}, radio);

      await jest.advanceTimersByTimeAsync(10);

      expect(events.slice(-2)).toEqual([
        { type: 'blocked', code: 'scanFailed' },
        { type: 'stopped', reason: 'failed' },
      ]);
      expect(arbiter.activeOwner()).toBeNull();
    });
  });

  describe('stopping', () => {
    it('stops once, releases the radio and ignores later frames', async () => {
      const { events, handle, arbiter } = setup('qnBroadcast');
      await jest.advanceTimersByTimeAsync(2_000);

      handle.stop();
      handle.stop();
      const countAtStop = events.length;
      await jest.advanceTimersByTimeAsync(BROADCAST_SPAN_MS);

      expect(events.filter((event) => event.type === 'stopped')).toEqual([
        { type: 'stopped', reason: 'requested' },
      ]);
      expect(events).toHaveLength(countAtStop);
      expect(arbiter.activeOwner()).toBeNull();
    });

    it('never scans when it is stopped before it finished starting', async () => {
      const radio = createSimulatedScaleRadio({ scenario: 'qnBroadcast' });
      const scan = jest.spyOn(radio, 'scan');
      const { handle, arbiter } = setup('qnBroadcast', {}, radio);

      handle.stop();
      await jest.advanceTimersByTimeAsync(0);

      expect(scan).not.toHaveBeenCalled();
      expect(arbiter.activeOwner()).toBeNull();
    });

    it('stops when the app goes to the background', async () => {
      let notify: (state: string) => void = () => undefined;
      jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
        notify = listener as (state: string) => void;

        return { remove: jest.fn() };
      });
      const { events, arbiter } = setup('qnBroadcast');
      await jest.advanceTimersByTimeAsync(1_000);

      notify('background');

      expect(events.at(-1)).toEqual({ type: 'stopped', reason: 'background' });
      expect(arbiter.activeOwner()).toBeNull();
    });

    it('stops when a sensor setup scan takes the radio over', async () => {
      const { events, arbiter } = setup('qnBroadcast');
      await jest.advanceTimersByTimeAsync(1_000);

      arbiter.claimScan('sensorDiscovery');

      expect(events.at(-1)).toEqual({ type: 'stopped', reason: 'preempted' });
      expect(arbiter.activeOwner()).toBe('sensorDiscovery');
    });
  });
});
