import { useCallback, useSyncExternalStore } from 'react';

import type { BlockKey } from '@/constants/circadian';
import {
  circadianBurnedKcal,
  currentCircadianBlockKey,
  MINUTES_PER_DAY,
  minutesSinceLocalMidnight,
} from '@/utils/circadianBurn';

export type UseCircadianBurnOptions = {
  enabled?: boolean;
  tickMs?: number;
};

export type UseCircadianBurnResult = {
  blockKey: BlockKey;
  burned: number;
  dayProgress: number;
  minutesSinceMidnight: number;
};

export function useCircadianBurn(
  tdee: number,
  { enabled = true, tickMs = 60_000 }: UseCircadianBurnOptions = {}
): UseCircadianBurnResult {
  const subscribe = useCallback(
    (onTick: () => void) => {
      if (!enabled) {
        return () => {};
      }

      const id = setInterval(onTick, tickMs);

      return () => clearInterval(id);
    },
    [enabled, tickMs]
  );

  const getSnapshot = useCallback(() => Math.floor(Date.now() / tickMs) * tickMs, [tickMs]);

  const tickAtMs = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const minutesSinceMidnight = minutesSinceLocalMidnight(new Date(tickAtMs));

  return {
    blockKey: currentCircadianBlockKey(minutesSinceMidnight),
    burned: circadianBurnedKcal(tdee, minutesSinceMidnight),
    dayProgress: Math.min(minutesSinceMidnight / MINUTES_PER_DAY, 1),
    minutesSinceMidnight,
  };
}
