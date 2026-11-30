import { createListeners } from '@/utils/createListeners';

export const HOSTED_SLOW_MS = 8000;

export type HostedWaitLine = 'working' | 'busy';

let backingOff = 0;
const { subscribe, notify } = createListeners();

export async function whileHostedBackingOff<T>(wait: () => Promise<T>): Promise<T> {
  backingOff += 1;
  notify();

  try {
    return await wait();
  } finally {
    backingOff -= 1;
    notify();
  }
}

export function isHostedBackingOff(): boolean {
  return backingOff > 0;
}

export const subscribeHostedBackoff = subscribe;

export function hostedWaitLine(elapsedMs: number, isBackingOff: boolean): HostedWaitLine | null {
  if (isBackingOff) {
    return 'busy';
  }

  return elapsedMs >= HOSTED_SLOW_MS ? 'working' : null;
}
