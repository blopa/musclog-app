import type { BlockKey } from '@/constants/circadian';
import { useClock } from '@/hooks/useClock';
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
  const tickAtMs = useClock(tickMs, enabled);
  const minutesSinceMidnight = minutesSinceLocalMidnight(new Date(tickAtMs));

  return {
    blockKey: currentCircadianBlockKey(minutesSinceMidnight),
    burned: circadianBurnedKcal(tdee, minutesSinceMidnight),
    dayProgress: Math.min(minutesSinceMidnight / MINUTES_PER_DAY, 1),
    minutesSinceMidnight,
  };
}
