import { WIT_DEVICE_PREFIX } from '@/modules/witmotion-ble/src/constants';

export type DiscoveredDevice = {
  id: string;
  advertisedName: string;
  rssi: number | null;
  lastSeenAt: number;
};

export type RankedDiscovery = {
  available: DiscoveredDevice[];
  alreadyAdded: DiscoveredDevice[];
  nearestId: string | null;
};

const SIGNAL_BUCKET_DB = 10;

/** Android silently ignores a sixth scan start within 30 seconds. */
export const SCAN_STARTS_WINDOW_MS = 30_000;
export const MAX_SCAN_STARTS_PER_WINDOW = 5;

export function scanStartWaitMs(starts: readonly number[], now: number): number {
  const recent = starts
    .filter((startedAt) => now - startedAt < SCAN_STARTS_WINDOW_MS)
    .sort((a, b) => a - b);
  const oldestBlocking = recent[recent.length - MAX_SCAN_STARTS_PER_WINDOW];

  return oldestBlocking === undefined ? 0 : oldestBlocking + SCAN_STARTS_WINDOW_MS - now;
}

function signalBucket(rssi: number | null): number {
  return rssi === null ? Number.NEGATIVE_INFINITY : Math.floor(rssi / SIGNAL_BUCKET_DB);
}

export function rankDiscovered(
  devices: readonly DiscoveredDevice[],
  savedIds: ReadonlySet<string>
): RankedDiscovery {
  const unique = new Map<string, DiscoveredDevice>();
  for (const device of devices) {
    if (device.advertisedName.startsWith(WIT_DEVICE_PREFIX)) {
      unique.set(device.id, device);
    }
  }

  const all = [...unique.values()];
  const available = all
    .filter((device) => !savedIds.has(device.id))
    .sort((a, b) => signalBucket(b.rssi) - signalBucket(a.rssi));
  const [first, second] = available;
  const isNearest =
    first !== undefined &&
    first.rssi !== null &&
    (second === undefined || signalBucket(first.rssi) > signalBucket(second.rssi));

  return {
    available,
    alreadyAdded: all.filter((device) => savedIds.has(device.id)),
    nearestId: isNearest ? first.id : null,
  };
}

export function recommendedDevice(ranked: RankedDiscovery): DiscoveredDevice | null {
  return ranked.available.length === 1 ? (ranked.available[0] ?? null) : null;
}
