import type { BlockKey } from '@/constants/circadian';
import { useClock } from '@/hooks/useClock';
import { useFoodDay } from '@/hooks/useFoodDay';
import {
  circadianBurnedSinceKcal,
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
  const { dayStartMinutes } = useFoodDay();
  const minutesSinceMidnight = minutesSinceLocalMidnight(new Date(tickAtMs));
  const minutesIntoDay =
    (minutesSinceMidnight - dayStartMinutes + MINUTES_PER_DAY) % MINUTES_PER_DAY;

  return {
    blockKey: currentCircadianBlockKey(minutesSinceMidnight),
    burned: circadianBurnedSinceKcal(tdee, minutesSinceMidnight, dayStartMinutes),
    dayProgress: minutesIntoDay / MINUTES_PER_DAY,
    minutesSinceMidnight,
  };
}
