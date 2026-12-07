import fs from 'fs';
import path from 'path';

jest.mock('buffer', () => jest.requireActual('buffer/'));

import { Buffer } from 'buffer';

import { createScaleAdapters } from '@/services/scales/adapterRegistry';
import {
  type LiveReadEvent,
  type LiveReadOptions,
  matchAdapter,
  runLiveRead,
} from '@/services/scales/liveSession';
import type { GattSession, ScaleAdvertisement, ScaleRadio } from '@/services/scales/types';

import { AE00_CHARS } from '../../../vendor/ble-scale-sync/tests/fixtures/qn/frames';
import {
  ADVERT_501,
  session as qnFixture,
} from '../../../vendor/ble-scale-sync/tests/fixtures/qn/cs10g-501';
import { normalizeUuid } from '../../../vendor/ble-scale-sync/shims/bleTypes';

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
const TRACE_NAME = '501-cs10g-refused-then-b1-slot-2';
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

const short = (uuid: string): string =>
  /^0000([0-9a-f]{4})00001000800000805f9b34fb$/.exec(uuid)?.[1] ?? uuid;

const qnAdvertisement: ScaleAdvertisement = {
  address: ADVERT_501.address,
  name: 'QN-Scale',
  localName: 'QN-Scale',
  rssi: -55,
  serviceUuids: ADVERT_501.serviceUuids,
  manufacturerData: {
    companyId: ADVERT_501.manufacturerData.id,
    data: Uint8Array.from(ADVERT_501.manufacturerData.data),
  },
  serviceData: [],
  rawScanRecord: null,
  seenAt: 0,
};

const unrelatedAdvertisement: ScaleAdvertisement = {
  address: '02:00:00:00:00:09',
  name: 'Headphones',
  localName: 'Headphones',
  rssi: -70,
  serviceUuids: ['180a'],
  manufacturerData: null,
  serviceData: [],
  rawScanRecord: null,
  seenAt: 0,
};

const profile = { heightCm: 180, age: 40, sex: 'male' as const };

function fakeSession() {
  const listeners = new Map<string, (bytes: Uint8Array) => void>();
  const characteristics = AE00_CHARS.map((uuid) => normalizeUuid(uuid));
  const session = {
    characteristics,
    read: jest.fn(async () => new Uint8Array(0)),
    write: jest.fn(async () => undefined),
    subscribe: jest.fn(async (uuid: string, onData: (bytes: Uint8Array) => void) => {
      listeners.set(normalizeUuid(uuid), onData);

      return () => {
        listeners.delete(normalizeUuid(uuid));
      };
    }),
    onLost: jest.fn(() => () => undefined),
    close: jest.fn(async () => undefined),
    deliver(uuid: string, hex: string) {
      listeners.get(normalizeUuid(uuid))?.(Uint8Array.from(Buffer.from(hex, 'hex')));
    },
  };

  return session;
}

function radioFor(session: ReturnType<typeof fakeSession>) {
  const connect = jest.fn(async () => session as unknown as GattSession);

  return { radio: { connect } as unknown as ScaleRadio, connect };
}

describe('matchAdapter', () => {
  const adapters = createScaleAdapters();

  it('returns the QN adapter for the captured QN advertisement', () => {
    expect(matchAdapter(qnAdvertisement, adapters)?.name).toBe('QN Scale');
  });

  it('returns null for an unrelated advertisement', () => {
    expect(matchAdapter(unrelatedAdvertisement, adapters)).toBeNull();
  });
});

describe('runLiveRead', () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  const goldenWrites = () => {
    const golden = JSON.parse(fs.readFileSync(GOLDEN_PATH, 'utf8')) as {
      writes: { uuid: string; hex: string; withResponse: boolean }[];
    };

    return golden.writes.map(({ uuid, hex, withResponse }) => ({ uuid, hex, withResponse }));
  };

  async function replayTrace(readProfile: LiveReadOptions['profile']) {
    const trace = qnFixture.traces[TRACE_NAME];
    const zone = jest.spyOn(Date.prototype, 'getTimezoneOffset').mockReturnValue(0);
    jest.useFakeTimers({ now: qnFixture.now, doNotFake: [...DO_NOT_FAKE] });
    try {
      const session = fakeSession();
      const { radio } = radioFor(session);
      const events: LiveReadEvent[] = [];
      const startedAt = Date.now();
      const outcome = runLiveRead({
        radio,
        advertisement: qnAdvertisement,
        adapters: createScaleAdapters(),
        profile: readProfile,
        connectTimeoutMs: 10_000,
        idleTimeoutMs: 120_000,
        signal: new AbortController().signal,
        onEvent: (event) => events.push(event),
      }).then(
        (value) => ({ value }),
        (error: unknown) => ({ error })
      );
      await jest.advanceTimersByTimeAsync(0);

      for (const step of trace.steps) {
        if (step.dir !== 'rx') {
          continue;
        }
        await jest.advanceTimersByTimeAsync(Math.max(0, startedAt + step.atMs - Date.now()));
        session.deliver(step.uuid ?? 'fff1', step.hex);
        await jest.advanceTimersByTimeAsync(0);
      }
      await jest.advanceTimersByTimeAsync(60_000);
      const { value, error } = await outcome;

      const transmitted = events.flatMap((event) =>
        event.kind === 'tx'
          ? [{ uuid: short(event.uuid), hex: event.hex, withResponse: event.withResponse }]
          : []
      );

      return { value, error, transmitted, session };
    } finally {
      zone.mockRestore();
    }
  }

  it('runs the vendored QN session over the radio and returns the captured reading', async () => {
    const expectedWrites = goldenWrites();
    const { value, error, transmitted, session } = await replayTrace({
      ...profile,
      lastKnownWeightKg: 78,
    });

    expect(error).toBeUndefined();
    expect(value?.weightKg).toBe(77.95);
    expect(value?.metrics.bmi).toBe(24.06);
    expect(transmitted).toHaveLength(expectedWrites.length);
    expect(transmitted).toEqual(expectedWrites);
    expect(session.close).toHaveBeenCalledTimes(1);
  });

  it('falls back to the adapter default anchor when no weight is given', async () => {
    const expectedWrites = goldenWrites();
    const { error, transmitted } = await replayTrace(profile);

    expect(error).toBeUndefined();
    expect(transmitted).toHaveLength(expectedWrites.length);
    const anchorIndexes = expectedWrites.flatMap((write, index) =>
      write.hex.startsWith('a206011e') ? [index] : []
    );
    expect(anchorIndexes.length).toBeGreaterThan(0);
    for (const index of anchorIndexes) {
      expect(transmitted[index]?.hex).not.toBe(expectedWrites[index]?.hex);
    }
  });

  it('rejects with noAdapter before connecting when no adapter matches', async () => {
    const session = fakeSession();
    const { radio, connect } = radioFor(session);

    await expect(
      runLiveRead({
        radio,
        advertisement: unrelatedAdvertisement,
        adapters: createScaleAdapters(),
        profile,
        connectTimeoutMs: 10_000,
        idleTimeoutMs: 1_000,
        signal: new AbortController().signal,
        onEvent: () => undefined,
      })
    ).rejects.toMatchObject({ reason: 'noAdapter' });
    expect(connect).not.toHaveBeenCalled();
  });

  it('rejects with cancelled and closes the session when the signal aborts', async () => {
    jest.useFakeTimers();
    const session = fakeSession();
    const { radio } = radioFor(session);
    const controller = new AbortController();
    const outcome = runLiveRead({
      radio,
      advertisement: qnAdvertisement,
      adapters: createScaleAdapters(),
      profile,
      connectTimeoutMs: 10_000,
      idleTimeoutMs: 120_000,
      signal: controller.signal,
      onEvent: () => undefined,
    });
    await jest.advanceTimersByTimeAsync(0);
    const failure = outcome.catch((error: unknown) => error);
    controller.abort();
    await expect(failure).resolves.toMatchObject({ reason: 'cancelled' });
    expect(session.close).toHaveBeenCalledTimes(1);
  });

  it('rejects with idleTimeout and closes the session when no frame arrives', async () => {
    jest.useFakeTimers();
    const session = fakeSession();
    const { radio } = radioFor(session);
    const outcome = runLiveRead({
      radio,
      advertisement: qnAdvertisement,
      adapters: createScaleAdapters(),
      profile,
      connectTimeoutMs: 10_000,
      idleTimeoutMs: 1_000,
      signal: new AbortController().signal,
      onEvent: () => undefined,
    });
    await jest.advanceTimersByTimeAsync(0);
    const failure = outcome.catch((error: unknown) => error);
    await jest.advanceTimersByTimeAsync(1_000);
    await expect(failure).resolves.toMatchObject({ reason: 'idleTimeout' });
    expect(session.close).toHaveBeenCalledTimes(1);
  });
});
