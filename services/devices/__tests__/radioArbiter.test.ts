import { createRadioArbiter } from '@/services/devices/radioArbiter';

function clockArbiter(start = 1_000_000) {
  let current = start;
  const arbiter = createRadioArbiter({ now: () => current });
  return {
    arbiter,
    advance: (ms: number) => {
      current += ms;
    },
  };
}

describe('radioArbiter', () => {
  it('grants a claim and reports the active owner', () => {
    const { arbiter } = clockArbiter();

    const lease = arbiter.claimScan('sensorDiscovery');

    expect(lease.ok).toBe(true);
    expect(arbiter.activeOwner()).toBe('sensorDiscovery');
  });

  it('refuses a scale scan while sensor discovery is active, without recording a start', () => {
    const { arbiter } = clockArbiter();
    arbiter.claimScan('sensorDiscovery');
    const startsBefore = [1, 2, 3, 4].map(() => arbiter.scanStartWaitMs());

    const refusal = arbiter.claimScan('scaleScan');

    expect(refusal).toEqual({ ok: false, reason: 'busy', waitMs: 0 });
    expect(arbiter.scanStartWaitMs()).toBe(0);
    expect(startsBefore).toEqual([0, 0, 0, 0]);
  });

  it('refuses a second claim by the owner that is already active', () => {
    const { arbiter } = clockArbiter();
    arbiter.claimScan('scaleScan');

    expect(arbiter.claimScan('scaleScan')).toEqual({ ok: false, reason: 'busy', waitMs: 0 });
  });

  it('preempts an active scale scan for sensor discovery exactly once', () => {
    const { arbiter } = clockArbiter();
    const onPreempted = jest.fn();
    const scaleLease = arbiter.claimScan('scaleScan', { onPreempted });
    expect(scaleLease.ok).toBe(true);

    const sensor = arbiter.claimScan('sensorDiscovery');

    expect(sensor.ok).toBe(true);
    expect(onPreempted).toHaveBeenCalledTimes(1);
    expect(arbiter.activeOwner()).toBe('sensorDiscovery');
  });

  it('keeps the preempted scale lease harmless and does not clear the sensor owner on its release', () => {
    const { arbiter } = clockArbiter();
    const scaleLease = arbiter.claimScan('scaleScan');
    arbiter.claimScan('sensorDiscovery');

    if (scaleLease.ok) {
      scaleLease.release();
    }

    expect(arbiter.activeOwner()).toBe('sensorDiscovery');
  });

  it('always grants a sensor scan and counts it, even when the budget is spent', () => {
    const { arbiter, advance } = clockArbiter();
    for (let i = 0; i < 5; i += 1) {
      const lease = arbiter.claimScan('sensorDiscovery');
      lease.release();
      advance(1_000);
    }
    expect(arbiter.scanStartWaitMs()).toBeGreaterThan(0);
    const waitBefore = arbiter.scanStartWaitMs();

    const sixth = arbiter.claimScan('sensorDiscovery');

    expect(sixth.ok).toBe(true);
    expect(arbiter.activeOwner()).toBe('sensorDiscovery');
    expect(arbiter.scanStartWaitMs()).toBeGreaterThanOrEqual(waitBefore);
  });

  it('lets a new sensor scan supersede one whose lease was never released', () => {
    const { arbiter } = clockArbiter();
    const first = arbiter.claimScan('sensorDiscovery');
    const second = arbiter.claimScan('sensorDiscovery');

    first.release();

    expect(second.ok).toBe(true);
    expect(arbiter.activeOwner()).toBe('sensorDiscovery');
  });

  it('refuses a scale scan once the sensor scans spent the budget', () => {
    const { arbiter, advance } = clockArbiter();
    for (let i = 0; i < 5; i += 1) {
      arbiter.claimScan('sensorDiscovery').release();
      advance(1_000);
    }

    const refused = arbiter.claimScan('scaleScan');

    expect(refused).toEqual({ ok: false, reason: 'scanThrottled', waitMs: expect.any(Number) });
  });

  it('refuses the sixth start inside 30 seconds and grants it after the window', () => {
    const { arbiter, advance } = clockArbiter();
    for (let i = 0; i < 5; i += 1) {
      const lease = arbiter.claimScan('scaleScan');
      expect(lease.ok).toBe(true);
      if (lease.ok) {
        lease.release();
      }
      advance(1_000);
    }

    const refused = arbiter.claimScan('scaleScan');

    expect(refused.ok).toBe(false);
    if (!refused.ok) {
      expect(refused.reason).toBe('scanThrottled');
      expect(refused.waitMs).toBeGreaterThan(0);
    }
    expect(arbiter.scanStartWaitMs()).toBeGreaterThan(0);

    advance(30_000);

    expect(arbiter.scanStartWaitMs()).toBe(0);
    expect(arbiter.claimScan('scaleScan').ok).toBe(true);
  });

  it('records nothing for a refused claim', () => {
    const { arbiter } = clockArbiter();
    for (let i = 0; i < 5; i += 1) {
      const lease = arbiter.claimScan('scaleScan');
      if (lease.ok) {
        lease.release();
      }
    }
    const wait = arbiter.scanStartWaitMs();

    arbiter.claimScan('scaleScan');

    expect(arbiter.scanStartWaitMs()).toBe(wait);
  });

  it('makes release idempotent and clears the owner once the active lease is released', () => {
    const { arbiter } = clockArbiter();
    const lease = arbiter.claimScan('sensorDiscovery');
    expect(lease.ok).toBe(true);
    if (!lease.ok) {
      return;
    }

    lease.release();
    lease.release();

    expect(arbiter.activeOwner()).toBeNull();
    expect(arbiter.claimScan('scaleScan').ok).toBe(true);
  });

  it('reset clears the owner and the recorded starts', () => {
    const { arbiter } = clockArbiter();
    for (let i = 0; i < 5; i += 1) {
      arbiter.claimScan('scaleScan');
      arbiter.reset();
    }
    arbiter.claimScan('sensorDiscovery');

    arbiter.reset();

    expect(arbiter.activeOwner()).toBeNull();
    expect(arbiter.scanStartWaitMs()).toBe(0);
  });
});
