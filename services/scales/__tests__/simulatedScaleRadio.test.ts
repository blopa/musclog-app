import fs from 'fs';
import path from 'path';

jest.mock('buffer', () => jest.requireActual('buffer/'));
jest.mock('react-native-ble-plx', () => ({
  BleError: class BleError extends Error {},
  BleErrorCode: {},
}));

import { createScaleAdapters } from '@/services/scales/adapterRegistry';
import { matchAdapter, runLiveRead } from '@/services/scales/liveSession';
import { createSimulatedScaleRadio } from '@/services/scales/simulatedScaleRadio';
import type { ScaleAdvertisement, ScaleRadio } from '@/services/scales/types';
import { decodeQnBroadcast } from '@/utils/scales/qnBroadcast';

const FIXTURE_PATH = path.join(
  __dirname,
  '..',
  '..',
  '..',
  'utils',
  'scales',
  '__tests__',
  'fixtures',
  'qnBroadcastFrames.json'
);
const GOLDEN_PATH = path.join(
  __dirname,
  '..',
  '..',
  '..',
  'vendor',
  'ble-scale-sync',
  'tests',
  'golden',
  'sessions',
  'qn',
  '501-cs10g-refused-then-b1-slot-2.json'
);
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
const SEQUENCE_SPAN_MS = 11_687;
const profile = { heightCm: 180, age: 40, sex: 'male' as const, lastKnownWeightKg: 78 };

const short = (uuid: string): string =>
  /^0000([0-9a-f]{4})00001000800000805f9b34fb$/.exec(uuid)?.[1] ?? uuid;

type Fixture = {
  idleAndRamp: { weightKg: number }[];
  lockSequence: { weightKg: number }[];
};

function collect(radio: ScaleRadio, timeoutMs: number) {
  const seen: ScaleAdvertisement[] = [];
  const stop = radio.scan({
    serviceUuids: null,
    onAdvertisement: (advertisement) => seen.push(advertisement),
    onError: () => undefined,
  });

  return { seen, stop, timeoutMs };
}

describe('createSimulatedScaleRadio', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('broadcasts the recorded QN frames, which decode to the recorded weights', async () => {
    const fixture = JSON.parse(fs.readFileSync(FIXTURE_PATH, 'utf8')) as Fixture;
    const radio = createSimulatedScaleRadio({ scenario: 'qnBroadcast' });
    const { seen, stop } = collect(radio, SEQUENCE_SPAN_MS + 1000);

    await jest.advanceTimersByTimeAsync(SEQUENCE_SPAN_MS + 1000);
    stop();

    const expectedWeights = [...fixture.idleAndRamp, ...fixture.lockSequence].map(
      (frame) => frame.weightKg
    );
    expect(seen).toHaveLength(expectedWeights.length);
    const decoded = seen.map((advertisement) =>
      decodeQnBroadcast(advertisement.manufacturerData!.data)
    );
    decoded.forEach((frame, index) => {
      expect(frame?.weightKg).toBe(expectedWeights[index]);
    });
    expect(decoded[decoded.length - 1]?.stable).toBe(true);
  });

  it('stops delivering broadcast frames once the scan is stopped', async () => {
    const radio = createSimulatedScaleRadio({ scenario: 'qnBroadcast' });
    const { seen, stop } = collect(radio, SEQUENCE_SPAN_MS);

    await jest.advanceTimersByTimeAsync(3000);
    stop();
    const countAtStop = seen.length;
    await jest.advanceTimersByTimeAsync(SEQUENCE_SPAN_MS);

    expect(countAtStop).toBeGreaterThan(0);
    expect(seen).toHaveLength(countAtStop);
  });

  it('delivers the same broadcast in a tenth of the time at timeScale 10', async () => {
    const radio = createSimulatedScaleRadio({ scenario: 'qnBroadcast', timeScale: 10 });
    const { seen, stop } = collect(radio, 0);

    await jest.advanceTimersByTimeAsync(Math.ceil(SEQUENCE_SPAN_MS / 10) + 10);
    stop();

    expect(seen).toHaveLength(34);
  });

  it('replays the captured GATT session through the live read, and writes what the golden recorded', async () => {
    const golden = JSON.parse(fs.readFileSync(GOLDEN_PATH, 'utf8')) as {
      writes: { uuid: string; hex: string; withResponse: boolean }[];
    };
    const expectedWrites = golden.writes.map(({ uuid, hex, withResponse }) => ({
      uuid,
      hex,
      withResponse,
    }));
    const zone = jest.spyOn(Date.prototype, 'getTimezoneOffset').mockReturnValue(0);
    jest.useFakeTimers({
      now: Date.parse('2026-10-25T23:33:03.545Z'),
      doNotFake: [...DO_NOT_FAKE],
    });
    try {
      const writes: { characteristic: string; hex: string; withResponse: boolean }[] = [];
      const radio = createSimulatedScaleRadio({
        scenario: 'qnGatt',
        onWrite: (write) => writes.push(write),
      });
      const { seen, stop } = collect(radio, 0);
      await jest.advanceTimersByTimeAsync(0);
      stop();

      const controller = new AbortController();
      const outcome = runLiveRead({
        radio,
        advertisement: seen[0]!,
        adapters: createScaleAdapters(),
        profile,
        connectTimeoutMs: 10_000,
        idleTimeoutMs: 120_000,
        signal: controller.signal,
        onEvent: () => undefined,
      }).then(
        (value) => ({ value }),
        (error: unknown) => ({ error })
      );
      await jest.advanceTimersByTimeAsync(100_000);
      const { value, error } = await outcome;

      expect(error).toBeUndefined();
      expect(value?.weightKg).toBe(77.95);
      expect(value?.metrics.bmi).toBe(24.06);
      expect(
        writes.map((write) => ({
          uuid: short(write.characteristic),
          hex: write.hex,
          withResponse: write.withResponse,
        }))
      ).toEqual(expectedWrites);
    } finally {
      zone.mockRestore();
    }
  });

  it('rejects the live read and closes the session when the link is lost', async () => {
    const zone = jest.spyOn(Date.prototype, 'getTimezoneOffset').mockReturnValue(0);
    jest.useFakeTimers({
      now: Date.parse('2026-10-25T23:33:03.545Z'),
      doNotFake: [...DO_NOT_FAKE],
    });
    try {
      const radio = createSimulatedScaleRadio({ scenario: 'interrupted' });
      const { seen, stop } = collect(radio, 0);
      await jest.advanceTimersByTimeAsync(0);
      stop();

      const outcome = runLiveRead({
        radio,
        advertisement: seen[0]!,
        adapters: createScaleAdapters(),
        profile,
        connectTimeoutMs: 10_000,
        idleTimeoutMs: 120_000,
        signal: new AbortController().signal,
        onEvent: () => undefined,
      }).then(
        () => 'resolved',
        () => 'rejected'
      );
      await jest.advanceTimersByTimeAsync(60_000);

      await expect(outcome).resolves.toBe('rejected');
    } finally {
      zone.mockRestore();
    }
  });

  it('emits an advertisement that no scale adapter matches', async () => {
    const radio = createSimulatedScaleRadio({ scenario: 'unsupported' });
    const { seen, stop } = collect(radio, 0);
    await jest.advanceTimersByTimeAsync(0);
    stop();

    expect(seen.length).toBeGreaterThan(0);
    expect(matchAdapter(seen[0]!, createScaleAdapters())).toBeNull();
  });

  it('reports Bluetooth as off, errors the scan and rejects connect', async () => {
    const radio = createSimulatedScaleRadio({ scenario: 'bluetoothOff' });
    const onError = jest.fn();
    const stop = radio.scan({ serviceUuids: null, onAdvertisement: jest.fn(), onError });
    await jest.advanceTimersByTimeAsync(0);
    stop();

    expect(await radio.readAdapter()).toBe('poweredOff');
    expect(onError).toHaveBeenCalledWith('bluetoothOff');
    await expect(
      radio.connect('ED:67:39:4A:B7:6B', { timeoutMs: 1000, signal: new AbortController().signal })
    ).rejects.toMatchObject({ code: 'bluetoothOff' });
  });

  it('emits nothing for the none scenario', async () => {
    const radio = createSimulatedScaleRadio({ scenario: 'none' });
    const onAdvertisement = jest.fn();
    const onError = jest.fn();
    const stop = radio.scan({ serviceUuids: null, onAdvertisement, onError });
    await jest.advanceTimersByTimeAsync(60_000);
    stop();

    expect(onAdvertisement).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
  });

  it('rejects connect with an aborted signal, both before and during the connect delay', async () => {
    const radio = createSimulatedScaleRadio({ scenario: 'qnGatt' });
    const before = new AbortController();
    before.abort();
    await expect(
      radio.connect('ED:67:39:4A:B7:6B', { timeoutMs: 1000, signal: before.signal })
    ).rejects.toMatchObject({ code: 'connectFailed' });

    const during = new AbortController();
    const connecting = radio.connect('ED:67:39:4A:B7:6B', {
      timeoutMs: 1000,
      signal: during.signal,
    });
    const failure = connecting.catch((error: unknown) => error);
    during.abort();
    await expect(failure).resolves.toMatchObject({ code: 'connectFailed' });
  });
});
