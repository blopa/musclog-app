import { useSyncExternalStore } from 'react';

const focusedBars = new Map<number, number>();
const listeners = new Set<() => void>();
let lastBarId = 0;

function notify() {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function bottomBarHeight(): number {
  let tallest = 0;
  for (const height of focusedBars.values()) {
    tallest = Math.max(tallest, height);
  }

  return tallest;
}

export function newBottomBarId(): number {
  lastBarId += 1;
  return lastBarId;
}

export function showBottomBar(id: number, height: number): () => void {
  focusedBars.set(id, height);
  notify();

  return () => {
    if (focusedBars.delete(id)) {
      notify();
    }
  };
}

export function useBottomBarHeight(): number {
  return useSyncExternalStore(subscribe, bottomBarHeight, () => 0);
}
