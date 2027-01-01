import { useSyncExternalStore } from 'react';

import { getDayStartMinutes, subscribeToDayStart } from '@/utils/dayStart';

export function useDayStartMinutes(): number {
  return useSyncExternalStore(subscribeToDayStart, getDayStartMinutes, getDayStartMinutes);
}
