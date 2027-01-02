import { subscribeToDayBoundary } from '@/utils/dayBoundary';
import { getSettingsMirror, subscribeToSettingsMirror } from '@/utils/settingsMirror';

const listeners = new Set<() => void>();
let stopClock: (() => void) | undefined;

export function getDayStartMinutes(): number {
  return getSettingsMirror()?.dayStartMinutes ?? 0;
}

function startClock(): () => void {
  const emit = () => listeners.forEach((listener) => listener());
  let armedFor = getDayStartMinutes();
  let stopBoundary = subscribeToDayBoundary(emit, getDayStartMinutes);
  const stopSetting = subscribeToSettingsMirror(() => {
    if (getDayStartMinutes() === armedFor) {
      return;
    }

    armedFor = getDayStartMinutes();
    stopBoundary();
    stopBoundary = subscribeToDayBoundary(emit, getDayStartMinutes);
    emit();
  });

  return () => {
    stopSetting();
    stopBoundary();
  };
}

export function subscribeToFoodClock(listener: () => void): () => void {
  listeners.add(listener);
  stopClock ??= startClock();

  return () => {
    listeners.delete(listener);

    if (listeners.size === 0) {
      stopClock?.();
      stopClock = undefined;
    }
  };
}
