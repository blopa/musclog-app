import { getHealthSyncFreshness, STALE_SYNC_AFTER_MS } from '@/utils/healthSyncFreshness';

describe('getHealthSyncFreshness', () => {
  const now = 1_700_000_000_000;

  it('returns never for zero, negative or non-finite timestamps', () => {
    expect(getHealthSyncFreshness(0, now)).toEqual({ kind: 'never' });
    expect(getHealthSyncFreshness(-100, now)).toEqual({ kind: 'never' });
    expect(getHealthSyncFreshness(Number.NaN, now)).toEqual({ kind: 'never' });
  });

  it('marks recent syncs as fresh and syncs older than 24h as stale', () => {
    expect(getHealthSyncFreshness(now - 60_000, now)).toEqual({
      kind: 'synced',
      atMs: now - 60_000,
      stale: false,
    });
    expect(getHealthSyncFreshness(now - STALE_SYNC_AFTER_MS, now)).toEqual({
      kind: 'synced',
      atMs: now - STALE_SYNC_AFTER_MS,
      stale: false,
    });
    expect(getHealthSyncFreshness(now - STALE_SYNC_AFTER_MS - 1, now)).toEqual({
      kind: 'synced',
      atMs: now - STALE_SYNC_AFTER_MS - 1,
      stale: true,
    });
  });
});
