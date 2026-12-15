import { AppState } from 'react-native';

import { BleDeviceService } from '@/database/services/BleDeviceService';
import type {
  WitMotionAdapterState,
  WitMotionDataBatch,
  WitMotionLink,
  WitMotionLinkEnd,
  WitMotionLinkPhase,
} from '@/modules/witmotion-ble/src/types';
import {
  DATA_TIMEOUT_MS,
  NOT_FOUND_AFTER_MS,
  RECEIVING_IDLE_MS,
  sensorLink,
  SETUP_CONNECT_TIMEOUT_MS,
} from '@/services/devices/sensorLink';
import { setSensorTransport } from '@/services/devices/transport';
import type { SensorTransport } from '@/services/devices/types';
import { isProduction } from '@/utils/app';
import type { BluetoothAccess } from '@/utils/devices/bluetoothReadiness';
import { deviceStatus } from '@/utils/devices/linkMachine';
import { reportMessage } from '@/utils/sentry';

jest.mock('@/utils/app', () => ({ isProduction: jest.fn(() => false) }));
jest.mock('@/database/services/BleDeviceService', () => ({
  BleDeviceService: { markUsed: jest.fn(async () => {}) },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn(async () => {}) }));
jest.mock('@/utils/sentry', () => ({ reportMessage: jest.fn() }));

const SENSOR = 'AA:BB:CC';
const OTHER = 'DD:EE:FF';

function createFakeTransport() {
  const linkListeners = new Set<(link: WitMotionLink) => void>();
  const dataListeners = new Set<(batch: WitMotionDataBatch) => void>();
  const adapterListeners = new Set<(state: WitMotionAdapterState) => void>();
  const connects: { deviceId: string; attemptId: string; rearm: boolean }[] = [];
  const fake = {
    access: 'granted' as BluetoothAccess,
    adapter: 'poweredOn' as WitMotionAdapterState,
    nativeSnapshot: null as null | { attemptId: string | null; phase: WitMotionLinkPhase | null },
    connects,
    disconnect: jest.fn(),
    last: () => connects[connects.length - 1]!,
    link(phase: WitMotionLinkPhase | null, end: WitMotionLinkEnd | null = null, attempt?: string) {
      const target = connects[connects.length - 1]!;
      const event = {
        attemptId: attempt ?? target.attemptId,
        deviceId: target.deviceId,
        phase,
        end,
      };
      linkListeners.forEach((listener) => listener(event));
    },
    stream() {
      fake.link('linkUp');
      fake.link('notifying');
      fake.link('streaming');
    },
    batch(attempt?: string) {
      const event = {
        attemptId: attempt ?? fake.last().attemptId,
        packets: [],
        packetCountDelta: 0,
        packetCountTotal: 0,
        receivedAt: 0,
        liveData: { batteryPercent: 80 },
      } as unknown as WitMotionDataBatch;
      dataListeners.forEach((listener) => listener(event));
    },
    setAdapter(next: WitMotionAdapterState) {
      fake.adapter = next;
      adapterListeners.forEach((listener) => listener(next));
    },
  };
  const transport: SensorTransport = {
    readAccess: async () => fake.access,
    requestAccess: async () => fake.access,
    readAdapter: () => fake.adapter,
    subscribeAdapter(listener) {
      adapterListeners.add(listener);
      listener(fake.adapter);
      return () => adapterListeners.delete(listener);
    },
    startDiscovery: () => () => undefined,
    connect: (deviceId, options) => {
      connects.push({ deviceId, ...options });
    },
    disconnect: fake.disconnect,
    subscribeLink(listener) {
      linkListeners.add(listener);
      return () => linkListeners.delete(listener);
    },
    subscribeData(listener) {
      dataListeners.add(listener);
      return () => dataListeners.delete(listener);
    },
    snapshot: async () =>
      fake.nativeSnapshot ?? { attemptId: fake.last().attemptId, phase: 'streaming' },
  };
  return { fake, transport };
}

const LOST: WitMotionLinkEnd = { reason: 'lost', code: 'linkLost' };

let fake: ReturnType<typeof createFakeTransport>['fake'];
const flush = () => jest.advanceTimersByTimeAsync(0);
const status = (deviceId = SENSOR) => deviceStatus(sensorLink.getSnapshot(), deviceId);

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  jest.mocked(isProduction).mockReturnValue(false);
  const created = createFakeTransport();
  fake = created.fake;
  setSensorTransport(created.transport);
});

afterEach(() => {
  sensorLink.reset();
  setSensorTransport(null);
  jest.useRealTimers();
});

describe('sensorLink', () => {
  it('opens one attempt for a repeated acquire and marks the sensor used when data flows', async () => {
    sensorLink.acquire('workout', SENSOR);
    sensorLink.acquire('workout', SENSOR);
    await flush();

    expect(fake.connects).toEqual([
      { deviceId: SENSOR, rearm: true, attemptId: expect.any(String) },
    ]);
    expect(status()).toBe('connecting');
    expect(BleDeviceService.markUsed).not.toHaveBeenCalled();

    fake.link('linkUp');
    expect(status()).toBe('preparing');
    fake.link('streaming');

    expect(status()).toBe('ready');
    expect(BleDeviceService.markUsed).toHaveBeenCalledWith(SENSOR);
  });

  it('emits once when data starts and once when it stops, never per batch', async () => {
    sensorLink.acquire('workout', SENSOR);
    await flush();
    fake.stream();
    fake.batch();
    const listener = jest.fn();
    sensorLink.subscribe(listener);
    const batches = jest.fn();
    sensorLink.onBatch(batches);

    fake.batch();
    fake.batch();
    fake.batch();

    expect(batches).toHaveBeenCalledTimes(3);
    expect(listener).not.toHaveBeenCalled();
    expect(sensorLink.getSnapshot()).toMatchObject({ receiving: true, batteryPercent: 80 });

    await jest.advanceTimersByTimeAsync(RECEIVING_IDLE_MS);

    expect(sensorLink.getSnapshot().receiving).toBe(false);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('ignores events and batches of an earlier attempt', async () => {
    sensorLink.acquire('workout', SENSOR);
    await flush();
    const first = fake.last().attemptId;
    sensorLink.connect('workout', SENSOR);
    await flush();
    const batches = jest.fn();
    sensorLink.onBatch(batches);

    fake.link('streaming', null, first);
    expect(status()).toBe('connecting');

    fake.stream();
    fake.batch(first);
    expect(batches).not.toHaveBeenCalled();
  });

  it('waits for a lost sensor, calls it not found after 30 s and gives a new link a new key', async () => {
    sensorLink.acquire('workout', SENSOR);
    await flush();
    fake.stream();
    const firstKey = sensorLink.currentLinkKey();
    const ended = jest.fn();
    sensorLink.onLinkEnded(ended);

    fake.link(null, LOST);

    expect(ended).toHaveBeenCalledWith(firstKey, 'lost');
    expect(status()).toBe('reconnecting');
    expect(sensorLink.currentLinkKey()).toBeNull();
    expect(fake.connects).toHaveLength(1);

    fake.link('connecting');
    await jest.advanceTimersByTimeAsync(NOT_FOUND_AFTER_MS);
    expect(status()).toBe('notFound');

    fake.stream();
    expect(status()).toBe('ready');
    expect(sensorLink.currentLinkKey()).not.toBe(firstKey);
  });

  it('calls a link that native is rearming not found when it stays down for 30 s', async () => {
    sensorLink.acquire('workout', SENSOR);
    await flush();
    fake.stream();

    fake.link('connecting');
    expect(status()).toBe('reconnecting');
    await jest.advanceTimersByTimeAsync(NOT_FOUND_AFTER_MS);

    expect(status()).toBe('notFound');
  });

  it('runs no timer for a streaming link until data arrives, and only the receiving one then', async () => {
    sensorLink.acquire('workout', SENSOR);
    await flush();
    fake.stream();
    expect(jest.getTimerCount()).toBe(0);

    fake.batch();
    expect(jest.getTimerCount()).toBe(1);
    await jest.advanceTimersByTimeAsync(RECEIVING_IDLE_MS);
    expect(jest.getTimerCount()).toBe(0);
  });

  it('gives up a setup attempt after the connect timeout and reports it without identifiers', async () => {
    sensorLink.connect('setup', SENSOR);
    await flush();
    expect(fake.last().rearm).toBe(false);

    await jest.advanceTimersByTimeAsync(SETUP_CONNECT_TIMEOUT_MS);

    expect(status()).toBe('couldNotConnect');
    expect(fake.disconnect).toHaveBeenCalled();
    expect(reportMessage).toHaveBeenCalledWith('device-connect-failed', {
      level: 'info',
      tags: { code: 'connectTimeout', phase: 'failed', platform: expect.any(String) },
    });
    expect(JSON.stringify(jest.mocked(reportMessage).mock.calls)).not.toContain(SENSOR);
  });

  it('retries a workout link that connected but sent no data', async () => {
    sensorLink.acquire('workout', SENSOR);
    await flush();
    fake.link('linkUp');

    await jest.advanceTimersByTimeAsync(DATA_TIMEOUT_MS);

    expect(fake.connects).toHaveLength(2);
    expect(status()).toBe('reconnecting');
  });

  it('asks for a waiting connection when a link opened for a screen is lost during a workout', async () => {
    sensorLink.connect('detail', SENSOR);
    await flush();
    fake.stream();
    sensorLink.acquire('workout', SENSOR);
    expect(fake.connects).toHaveLength(1);

    fake.link(null, LOST);
    await flush();

    expect(fake.connects).toHaveLength(2);
    expect(fake.last().rearm).toBe(true);
  });

  it('never prompts or connects without access', async () => {
    fake.access = 'notDetermined';

    sensorLink.acquire('workout', SENSOR);
    await flush();

    expect(status()).toBe('needsAccess');
    expect(fake.connects).toHaveLength(0);
  });

  it('keeps a sensor the person turned off, even when Bluetooth returns', async () => {
    sensorLink.acquire('workout', SENSOR);
    await flush();
    fake.stream();
    const ended = jest.fn();
    sensorLink.onLinkEnded(ended);

    sensorLink.disconnect();
    fake.setAdapter('poweredOff');
    fake.setAdapter('poweredOn');
    sensorLink.acquire('workout', SENSOR);
    await flush();

    expect(ended).toHaveBeenCalledWith(expect.any(String), 'requested');
    expect(status()).toBe('off');
    expect(fake.connects).toHaveLength(1);

    sensorLink.connect('workout', SENSOR);
    await flush();
    expect(fake.connects).toHaveLength(2);
  });

  it('shows Bluetooth off and recovers without a tap when it returns', async () => {
    sensorLink.acquire('workout', SENSOR);
    await flush();
    fake.stream();

    fake.setAdapter('poweredOff');
    expect(status()).toBe('bluetoothOff');

    fake.setAdapter('poweredOn');
    expect(status()).toBe('reconnecting');
    fake.link('connecting');
    fake.stream();
    expect(status()).toBe('ready');
  });

  it('disconnects when the last owner leaves and reports a workout that never got it back', async () => {
    sensorLink.acquire('workout', SENSOR);
    await flush();
    fake.stream();
    fake.link(null, LOST);

    sensorLink.release('workout');

    expect(fake.disconnect).toHaveBeenCalled();
    expect(status()).toBe('notConnected');
    expect(reportMessage).toHaveBeenCalledWith('device-reconnect-gave-up', expect.anything());
  });

  it('reports a workout that never got its sensor back only from a development build', async () => {
    jest.mocked(isProduction).mockReturnValue(true);
    sensorLink.acquire('workout', SENSOR);
    await flush();
    fake.stream();
    fake.link(null, LOST);

    sensorLink.release('workout');

    expect(fake.disconnect).toHaveBeenCalled();
    expect(reportMessage).not.toHaveBeenCalledWith('device-reconnect-gave-up', expect.anything());
  });

  it('keeps the workout link when another screen releases it', async () => {
    sensorLink.acquire('workout', SENSOR);
    await flush();
    fake.stream();
    sensorLink.connect('detail', SENSOR);

    sensorLink.release('detail');

    expect(fake.disconnect).not.toHaveBeenCalled();
    expect(status()).toBe('ready');
  });

  it('returns to the workout sensor after another sensor was released', async () => {
    sensorLink.acquire('workout', SENSOR);
    await flush();
    sensorLink.connect('detail', OTHER);
    await flush();
    expect(fake.last().deviceId).toBe(OTHER);

    sensorLink.release('detail');
    await flush();

    expect(fake.last()).toMatchObject({ deviceId: SENSOR, rearm: true });
  });

  it('notices on return to the app that native lost the link', async () => {
    const addEventListener = jest.spyOn(AppState, 'addEventListener');
    sensorLink.acquire('workout', SENSOR);
    await flush();
    fake.stream();
    fake.nativeSnapshot = { attemptId: fake.last().attemptId, phase: null };

    const onChange = addEventListener.mock.calls.at(-1)![1];
    onChange('active');
    await flush();

    expect(status()).toBe('reconnecting');
    expect(fake.connects).toHaveLength(2);
  });
});
