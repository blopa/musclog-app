import { scanStartWaitMs } from '@/utils/devices/discovery';

export type RadioOwner = 'sensorDiscovery' | 'scaleScan';
export type RadioRefusal = { ok: false; reason: 'busy' | 'scanThrottled'; waitMs: number };
export type RadioLease = { ok: true; release: () => void };
export interface ClaimOptions {
  onPreempted?: () => void;
}
export interface RadioArbiter {
  claimScan(owner: 'sensorDiscovery'): RadioLease;
  claimScan(owner: 'scaleScan', options?: ClaimOptions): RadioLease | RadioRefusal;
  scanStartWaitMs(now?: number): number;
  activeOwner(): RadioOwner | null;
  reset(): void;
}

type ActiveClaim = {
  owner: RadioOwner;
  token: object;
  onPreempted: (() => void) | undefined;
};

const MAX_RECORDED_STARTS = 10;

export function createRadioArbiter(options: { now?: () => number } = {}): RadioArbiter {
  const now = options.now ?? Date.now;
  let active: ActiveClaim | null = null;
  let starts: number[] = [];

  function waitMs(at: number): number {
    return scanStartWaitMs(starts, at);
  }

  function recordStart(at: number): void {
    starts.push(at);
    starts = starts.slice(Math.max(0, starts.length - MAX_RECORDED_STARTS));
  }

  function grant(owner: RadioOwner, onPreempted: (() => void) | undefined): RadioLease {
    const token = {};
    active = { owner, token, onPreempted };
    recordStart(now());

    return {
      ok: true,
      release: () => {
        if (active?.token === token) {
          active = null;
        }
      },
    };
  }

  function claimScan(owner: 'sensorDiscovery'): RadioLease;
  function claimScan(owner: 'scaleScan', options?: ClaimOptions): RadioLease | RadioRefusal;
  function claimScan(
    owner: RadioOwner,
    claimOptions: ClaimOptions = {}
  ): RadioLease | RadioRefusal {
    if (owner === 'sensorDiscovery') {
      const preempted = active;
      active = null;
      if (preempted?.owner === 'scaleScan') {
        preempted.onPreempted?.();
      }

      return grant(owner, undefined);
    }

    if (active) {
      return { ok: false, reason: 'busy', waitMs: 0 };
    }

    const wait = waitMs(now());
    if (wait > 0) {
      return { ok: false, reason: 'scanThrottled', waitMs: wait };
    }

    return grant(owner, claimOptions.onPreempted);
  }

  return {
    claimScan,
    scanStartWaitMs(at = now()) {
      return waitMs(at);
    },
    activeOwner() {
      return active?.owner ?? null;
    },
    reset() {
      active = null;
      starts = [];
    },
  };
}

export const radioArbiter: RadioArbiter = createRadioArbiter();
