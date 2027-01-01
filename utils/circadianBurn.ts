import { BLOCK_DURATION, BLOCK_FRACTIONS, type BlockKey } from '@/constants/circadian';
import { localDayStartMs } from '@/utils/calendarDate';

export const MINUTES_PER_DAY = 1440;

export const CIRCADIAN_SEGMENTS = [
  { start: 0, end: 180, blockKey: 'earlySlеep' },
  { start: 180, end: 420, blockKey: 'nadir' },
  { start: 420, end: 660, blockKey: 'morning' },
  { start: 660, end: 900, blockKey: 'midday' },
  { start: 900, end: 1140, blockKey: 'peak' },
  { start: 1140, end: 1380, blockKey: 'evening' },
  { start: 1380, end: MINUTES_PER_DAY, blockKey: 'earlySlеep' },
] as const satisfies readonly { blockKey: BlockKey; end: number; start: number }[];

export function circadianRatePerMinute(blockKey: BlockKey): number {
  return BLOCK_FRACTIONS[blockKey] / BLOCK_DURATION;
}

export function circadianBurnedKcal(tdee: number, minutesSinceMidnight: number): number {
  let burned = 0;

  for (const segment of CIRCADIAN_SEGMENTS) {
    if (minutesSinceMidnight <= segment.start) {
      break;
    }

    const elapsed = Math.min(minutesSinceMidnight, segment.end) - segment.start;
    burned += elapsed * circadianRatePerMinute(segment.blockKey) * tdee;
  }

  return burned;
}

export function circadianBurnedSinceKcal(
  tdee: number,
  minutesSinceMidnight: number,
  sinceMinutes: number
): number {
  const burned =
    circadianBurnedKcal(tdee, minutesSinceMidnight) - circadianBurnedKcal(tdee, sinceMinutes);

  return minutesSinceMidnight < sinceMinutes ? burned + tdee : burned;
}

export function currentCircadianBlockKey(minutesSinceMidnight: number): BlockKey {
  for (const segment of CIRCADIAN_SEGMENTS) {
    if (minutesSinceMidnight < segment.end) {
      return segment.blockKey;
    }
  }

  return CIRCADIAN_SEGMENTS[CIRCADIAN_SEGMENTS.length - 1].blockKey;
}

export function circadianInstantRate(tdee: number, blockKey: BlockKey) {
  const perMinute = circadianRatePerMinute(blockKey) * tdee;

  return { perHour: perMinute * 60, perMinute, perSecond: perMinute / 60 };
}

export function minutesSinceLocalMidnight(now: Date = new Date()): number {
  return (now.getTime() - localDayStartMs(now)) / 60_000;
}
