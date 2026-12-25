import { useSyncExternalStore } from 'react';

import { createListeners } from '@/utils/createListeners';

const focusedBars = new Map<number, number>();
const { subscribe, notify } = createListeners();
let lastBarId = 0;
let lastShownHeight = 0;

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
  lastShownHeight = height;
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

export function lastBottomBarHeight(): number {
  return lastShownHeight;
}

export function useLastBottomBarHeight(): number {
  return useSyncExternalStore(subscribe, lastBottomBarHeight, () => 0);
}
