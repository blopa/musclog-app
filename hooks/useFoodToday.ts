import { useSyncExternalStore } from 'react';

import { subscribeToDayBoundary } from '@/utils/dayBoundary';
import { getDayStartMinutes, subscribeToDayStart } from '@/utils/dayStart';
import { foodTodayMs } from '@/utils/foodDay';

function subscribe(onChange: () => void): () => void {
  let stopClock = subscribeToDayBoundary(onChange, getDayStartMinutes);
  const stopSetting = subscribeToDayStart(() => {
    stopClock();
    stopClock = subscribeToDayBoundary(onChange, getDayStartMinutes);
    onChange();
  });

  return () => {
    stopSetting();
    stopClock();
  };
}

const getSnapshot = () => foodTodayMs();

export function useFoodToday(): number {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
