import type { DiscoveredDevice } from '@/utils/devices/discovery';
import {
  rankDiscovered,
  recommendedDevice,
  SCAN_STARTS_WINDOW_MS,
  scanStartWaitMs,
} from '@/utils/devices/discovery';

const device = (
  id: string,
  rssi: number | null,
  advertisedName = 'WT901BLE'
): DiscoveredDevice => ({
  id,
  advertisedName,
  rssi,
  lastSeenAt: 0,
});

const NONE = new Set<string>();

describe('rankDiscovered', () => {
  it('collapses a repeated id so the latest sighting wins', () => {
    const ranked = rankDiscovered([device('a', -80), device('b', -50), device('a', -40)], NONE);
    expect(ranked.available.map((d) => d.id)).toEqual(['a', 'b']);
    expect(ranked.available[0]?.rssi).toBe(-40);
  });

  it('hides names that do not start with WT, including an empty name', () => {
    const ranked = rankDiscovered(
      [
        device('a', -50),
        device('b', -50, 'Headphones'),
        device('c', -50, ''),
        device('d', -50, 'xWT'),
      ],
      NONE
    );
    expect(ranked.available.map((d) => d.id)).toEqual(['a']);
  });

  it('moves saved devices to alreadyAdded', () => {
    const ranked = rankDiscovered([device('a', -50), device('b', -60)], new Set(['b']));
    expect(ranked.available.map((d) => d.id)).toEqual(['a']);
    expect(ranked.alreadyAdded.map((d) => d.id)).toEqual(['b']);
  });

  it('sorts by 10 dB buckets and keeps first-seen order inside one bucket', () => {
    const ranked = rankDiscovered(
      [device('weak', -85), device('first', -52), device('second', -58), device('strong', -41)],
      NONE
    );
    expect(ranked.available.map((d) => d.id)).toEqual(['strong', 'first', 'second', 'weak']);
  });

  it('places a null rssi last', () => {
    const ranked = rankDiscovered([device('unknown', null), device('weak', -90)], NONE);
    expect(ranked.available.map((d) => d.id)).toEqual(['weak', 'unknown']);
  });

  it('names the nearest device when it is in a strictly nearer bucket', () => {
    const ranked = rankDiscovered([device('near', -40), device('far', -70)], NONE);
    expect(ranked.nearestId).toBe('near');
  });

  it('does not name a nearest device when the top two share a bucket', () => {
    const ranked = rankDiscovered([device('a', -41), device('b', -45)], NONE);
    expect(ranked.nearestId).toBeNull();
  });

  it('names the only available device when its rssi is known', () => {
    expect(rankDiscovered([device('solo', -70)], NONE).nearestId).toBe('solo');
  });

  it('does not name a nearest device when the only one has no rssi', () => {
    expect(rankDiscovered([device('solo', null)], NONE).nearestId).toBeNull();
  });

  it('does not name a nearest device when there are none', () => {
    expect(rankDiscovered([], NONE).nearestId).toBeNull();
  });
});

describe('recommendedDevice', () => {
  it('recommends the device when exactly one is available', () => {
    const ranked = rankDiscovered([device('only', -60)], NONE);
    expect(recommendedDevice(ranked)?.id).toBe('only');
  });

  it('recommends nothing when two devices are available', () => {
    const ranked = rankDiscovered([device('a', -60), device('b', -60)], NONE);
    expect(recommendedDevice(ranked)).toBeNull();
  });

  it('recommends nothing when the only device is already added', () => {
    const ranked = rankDiscovered([device('a', -60)], new Set(['a']));
    expect(recommendedDevice(ranked)).toBeNull();
  });
});

describe('scanStartWaitMs', () => {
  const now = 100_000;

  it('allows a fifth start inside the window', () => {
    expect(scanStartWaitMs([now - 4000, now - 3000, now - 2000, now - 1000], now)).toBe(0);
  });

  it('holds a sixth start until the oldest of the five leaves the window', () => {
    const starts = [now - 5000, now - 4000, now - 3000, now - 2000, now - 1000];

    expect(scanStartWaitMs(starts, now)).toBe(SCAN_STARTS_WINDOW_MS - 5000);
  });

  it('forgets starts older than the window', () => {
    const old = now - SCAN_STARTS_WINDOW_MS - 1;

    expect(scanStartWaitMs([old, old, old, old, old], now)).toBe(0);
  });
});
