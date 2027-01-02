import { createListeners } from '@/utils/createListeners';
import { subscribeToDayBoundary } from '@/utils/dayBoundary';

let dayStart = 0;
let stopBoundary: (() => void) | undefined;
const { subscribe, notify } = createListeners();
let subscribers = 0;

export function getDayStartMinutes(): number {
  return dayStart;
}

function armBoundary(): () => void {
  return subscribeToDayBoundary(notify, getDayStartMinutes);
}

export function setDayStartMinutes(next: number): void {
  if (next === dayStart) {
    return;
  }

  dayStart = next;

  if (stopBoundary) {
    stopBoundary();
    stopBoundary = armBoundary();
  }

  notify();
}

export function subscribeToFoodClock(listener: () => void): () => void {
  const unsubscribe = subscribe(listener);
  subscribers += 1;
  stopBoundary ??= armBoundary();

  return () => {
    unsubscribe();
    subscribers -= 1;

    if (subscribers === 0) {
      stopBoundary?.();
      stopBoundary = undefined;
    }
  };
}
