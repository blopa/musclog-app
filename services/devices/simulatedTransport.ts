import type {
  WitMotionAdapterState,
  WitMotionDataBatch,
  WitMotionLink,
  WitMotionLinkEnd,
  WitMotionLinkPhase,
  WitMotionPacket,
} from '@/modules/witmotion-ble/src/types';
import type { BluetoothAccess } from '@/utils/devices/bluetoothReadiness';
import type { DiscoveredDevice } from '@/utils/devices/discovery';

import type { SensorTransport } from './types';

export const SIMULATION_SCENARIOS = [
  'normal',
  'none',
  'twoSensors',
  'dropAfter',
  'connectFails',
  'bluetoothOff',
  'accessDenied',
] as const;

export type SimulationScenario = (typeof SIMULATION_SCENARIOS)[number];

export const SIMULATED_SENSOR_ID = 'SIM:00:00:00:00:68';

export const SIMULATION_TIMING = {
  discoveryMs: 600,
  linkUpMs: 400,
  notifyingMs: 700,
  streamingMs: 900,
  batchMs: 250,
  samplesPerBatch: 25,
  dropAfterMs: 6000,
  returnAfterMs: 4000,
};

const SENSORS: DiscoveredDevice[] = [
  { id: SIMULATED_SENSOR_ID, advertisedName: 'WT901BLE68', rssi: -52, lastSeenAt: 0 },
  { id: 'SIM:00:00:00:00:12', advertisedName: 'WT901BLE12', rssi: -78, lastSeenAt: 0 },
];

type Link = { attemptId: string; deviceId: string; rearm: boolean };

export function isSimulationScenario(value: unknown): value is SimulationScenario {
  return SIMULATION_SCENARIOS.some((scenario) => scenario === value);
}

export function createSimulatedTransport(scenario: SimulationScenario) {
  let adapter: WitMotionAdapterState = scenario === 'bluetoothOff' ? 'poweredOff' : 'poweredOn';
  let access: BluetoothAccess = scenario === 'accessDenied' ? 'notDetermined' : 'granted';
  let link: Link | null = null;
  let phase: WitMotionLinkPhase | null = null;
  let sample = 0;
  let packetCount = 0;
  let hasDropped = false;
  let linkTimers: ReturnType<typeof setTimeout>[] = [];
  let stream: ReturnType<typeof setInterval> | null = null;
  const adapterListeners = new Set<(state: WitMotionAdapterState) => void>();
  const linkListeners = new Set<(link: WitMotionLink) => void>();
  const dataListeners = new Set<(batch: WitMotionDataBatch) => void>();

  const clearLink = () => {
    linkTimers.forEach(clearTimeout);
    linkTimers = [];
    if (stream) {
      clearInterval(stream);
      stream = null;
    }

    phase = null;
  };

  const emitLink = (
    target: Link,
    next: WitMotionLinkPhase | null,
    end: WitMotionLinkEnd | null
  ) => {
    const event: WitMotionLink = {
      attemptId: target.attemptId,
      deviceId: target.deviceId,
      phase: next,
      end,
    };
    for (const listener of linkListeners) {
      listener(event);
    }
  };

  const setPhase = (target: Link, next: WitMotionLinkPhase) => {
    phase = next;
    emitLink(target, next, null);
  };

  const emitBatch = (target: Link) => {
    const now = Date.now();
    const packets: WitMotionPacket[] = [];
    for (let index = 0; index < SIMULATION_TIMING.samplesPerBatch; index += 1) {
      sample += 1;
      const turn = sample / 100;
      packets.push({
        kind: 'motion',
        timestamp: now - (SIMULATION_TIMING.samplesPerBatch - 1 - index) * 10,
        accel: { x: Math.sin(turn), y: Math.cos(turn), z: 1 },
        gyro: { x: 10 * Math.cos(turn * 2), y: 10 * Math.sin(turn * 2), z: 0 },
        angle: { x: 30 * Math.sin(turn * 2), y: 20 * Math.cos(turn * 2), z: 0 },
      });
    }

    packetCount += packets.length;
    const last = packets[packets.length - 1] as Extract<WitMotionPacket, { kind: 'motion' }>;
    const batch: WitMotionDataBatch = {
      attemptId: target.attemptId,
      packets,
      packetCountDelta: packets.length,
      packetCountTotal: packetCount,
      receivedAt: now,
      liveData: {
        accel: last.accel,
        gyro: last.gyro,
        angle: last.angle,
        magnetic: null,
        batteryVoltage: 3.9,
        batteryPercent: 80,
        updatedAt: now,
      },
    };
    for (const listener of dataListeners) {
      listener(batch);
    }
  };

  const endLink = (target: Link, end: WitMotionLinkEnd) => {
    clearLink();
    emitLink(target, null, end);
  };

  const open = (target: Link) => {
    clearLink();
    link = target;
    packetCount = 0;

    if (adapter !== 'poweredOn') {
      endLink(target, { reason: 'bluetoothOff', code: 'bluetoothOff' });
      return;
    }

    setPhase(target, 'connecting');
    if (scenario === 'connectFails') {
      linkTimers.push(
        setTimeout(() => {
          endLink(target, { reason: 'failed', code: 'connectFailed' });
        }, SIMULATION_TIMING.linkUpMs)
      );
      return;
    }

    linkTimers.push(
      setTimeout(() => setPhase(target, 'linkUp'), SIMULATION_TIMING.linkUpMs),
      setTimeout(() => setPhase(target, 'notifying'), SIMULATION_TIMING.notifyingMs),
      setTimeout(() => {
        setPhase(target, 'streaming');
        stream = setInterval(() => emitBatch(target), SIMULATION_TIMING.batchMs);
        if (scenario === 'dropAfter' && !hasDropped) {
          linkTimers.push(setTimeout(drop, SIMULATION_TIMING.dropAfterMs));
        }
      }, SIMULATION_TIMING.streamingMs)
    );
  };

  const drop = () => {
    const target = link;
    if (!target || phase === null) {
      return;
    }

    hasDropped = true;
    endLink(target, { reason: 'lost', code: 'linkLost' });
    if (target.rearm) {
      linkTimers.push(setTimeout(() => open(target), SIMULATION_TIMING.returnAfterMs));
    }
  };

  const setAdapter = (next: WitMotionAdapterState) => {
    if (next === adapter) {
      return;
    }

    adapter = next;
    for (const listener of adapterListeners) {
      listener(next);
    }

    if (!link) {
      return;
    }

    if (next === 'poweredOn') {
      if (link.rearm) {
        open(link);
      }
    } else if (phase !== null) {
      endLink(link, { reason: 'bluetoothOff', code: 'bluetoothOff' });
    }
  };

  const transport: SensorTransport = {
    readAccess: async () => access,
    requestAccess: async () => {
      access = scenario === 'accessDenied' ? 'blocked' : 'granted';
      return access;
    },
    requestEnableAdapter: async () => {
      setAdapter('poweredOn');
      return true;
    },
    readAdapter: () => adapter,
    subscribeAdapter(callback) {
      adapterListeners.add(callback);
      callback(adapter);
      return () => {
        adapterListeners.delete(callback);
      };
    },
    startDiscovery({ onUpdate, onError, timeoutMs }) {
      if (adapter !== 'poweredOn') {
        onError('bluetoothOff');
        return () => undefined;
      }

      const found = scenario === 'none' ? [] : SENSORS.slice(0, scenario === 'twoSensors' ? 2 : 1);
      const timer = setTimeout(
        () => onUpdate(found.map((device) => ({ ...device, lastSeenAt: Date.now() }))),
        Math.min(SIMULATION_TIMING.discoveryMs, timeoutMs)
      );
      return () => clearTimeout(timer);
    },
    connect(deviceId, { attemptId, rearm }) {
      open({ attemptId, deviceId, rearm });
    },
    disconnect() {
      const target = link;
      link = null;
      const wasOpen = phase !== null;
      clearLink();
      if (target && wasOpen) {
        emitLink(target, null, { reason: 'requested', code: 'linkLost' });
      }
    },
    subscribeLink(callback) {
      linkListeners.add(callback);
      return () => {
        linkListeners.delete(callback);
      };
    },
    subscribeData(callback) {
      dataListeners.add(callback);
      return () => {
        dataListeners.delete(callback);
      };
    },
    snapshot: async () => ({ attemptId: link?.attemptId ?? null, phase }),
  };

  return Object.assign(transport, {
    controls: {
      setAdapter,
      drop,
    },
  });
}
