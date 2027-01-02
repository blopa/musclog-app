import { useMemo, useSyncExternalStore } from 'react';

import { subscribeToDayBoundary } from '@/utils/dayBoundary';
import { getDayStartMinutes, subscribeToDayStart } from '@/utils/dayStart';
import { foodTodayMs } from '@/utils/foodDay';

export type FoodDay = {
  todayMs: number;
  dayStartMinutes: number;
  key: string;
};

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

const getSnapshot = () => `${foodTodayMs()}:${getDayStartMinutes()}`;

export function useFoodDay(): FoodDay {
  const key = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  return useMemo(() => {
    const [todayMs, dayStartMinutes] = key.split(':').map(Number);

    return { todayMs, dayStartMinutes, key };
  }, [key]);
}
