import { createListeners } from '@/utils/createListeners';

export type HostedSignal = 'ok' | 'daily_full' | 'unavailable' | 'removed' | 'exhausted';

let current: HostedSignal | null = null;
const { subscribe, notify } = createListeners();

export function setHostedSignal(signal: HostedSignal | null): void {
  if (current === signal) {
    return;
  }

  current = signal;
  notify();
}

export function getHostedSignal(): HostedSignal | null {
  return current;
}

export const subscribeHostedSignal = subscribe;
