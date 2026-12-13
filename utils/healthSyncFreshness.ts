export const STALE_SYNC_AFTER_MS = 24 * 60 * 60 * 1000;

export type HealthSyncFreshness =
  { kind: 'never' } | { kind: 'synced'; atMs: number; stale: boolean };

/** A sync older than a day usually means the phone's battery manager stopped the background job. */
export function getHealthSyncFreshness(lastSyncMs: number, nowMs: number): HealthSyncFreshness {
  if (!Number.isFinite(lastSyncMs) || lastSyncMs <= 0) {
    return { kind: 'never' };
  }

  return { kind: 'synced', atMs: lastSyncMs, stale: nowMs - lastSyncMs > STALE_SYNC_AFTER_MS };
}
