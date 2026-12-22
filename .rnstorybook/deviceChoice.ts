import { useSyncExternalStore } from 'react';

import {
  DEFAULT_DEVICE_CHOICE,
  DEVICE_STORAGE_KEY,
  type DeviceChoice,
  parseDeviceChoice,
} from './storyFrame';

const listeners = new Set<() => void>();
let current: DeviceChoice | null = null;

function readStored(): string | null {
  try {
    return globalThis.localStorage?.getItem(DEVICE_STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
}

function getSnapshot(): DeviceChoice {
  current ??= parseDeviceChoice(readStored());

  return current;
}

function subscribe(listener: () => void) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

function persist(choice: DeviceChoice) {
  try {
    globalThis.localStorage?.setItem(DEVICE_STORAGE_KEY, JSON.stringify(choice));
  } catch {
    return;
  }
}

export function setDeviceChoice(next: DeviceChoice) {
  current = next;
  persist(next);
  listeners.forEach((listener) => listener());
}

export function useDeviceChoice(): DeviceChoice {
  return useSyncExternalStore(subscribe, getSnapshot, () => DEFAULT_DEVICE_CHOICE);
}
