import { useSyncExternalStore } from 'react';

import { localDayStartMs } from '@/utils/calendarDate';
import { subscribeToDayBoundary } from '@/utils/dayBoundary';

const subscribe = (onChange: () => void) => subscribeToDayBoundary(onChange, () => 0);

const getSnapshot = () => localDayStartMs(new Date());

export function useLocalToday(): number {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
