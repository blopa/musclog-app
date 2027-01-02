import { useMemo, useSyncExternalStore } from 'react';

import { getDayStartMinutes, subscribeToFoodClock } from '@/utils/foodClock';
import { foodTodayMs } from '@/utils/foodDay';

export type FoodDay = {
  todayMs: number;
  dayStartMinutes: number;
  key: string;
};

const getSnapshot = () => `${foodTodayMs()}:${getDayStartMinutes()}`;

export function useFoodDay(): FoodDay {
  const key = useSyncExternalStore(subscribeToFoodClock, getSnapshot, getSnapshot);

  return useMemo(() => {
    const [todayMs, dayStartMinutes] = key.split(':').map(Number);

    return { todayMs, dayStartMinutes, key };
  }, [key]);
}
