import { subMonths, subYears } from 'date-fns';

import {
  localDayClosedRangeMaxMs,
  localDayKeyPlusCalendarDays,
  localDayStartMs,
} from '@/utils/calendarDate';

export const HISTORY_PERIODS = ['30D', '3M', '6M', '1Y', 'ALL'] as const;

export type HistoryPeriod = (typeof HISTORY_PERIODS)[number];

export function isHistoryPeriod(value: string): value is HistoryPeriod {
  return HISTORY_PERIODS.some((period) => period === value);
}

export const DEFAULT_HISTORY_PERIOD: HistoryPeriod = '30D';

export type HistoryDateRange = { startDate: number; endDate: number };

export function historyPeriodRange(
  period: HistoryPeriod,
  now: Date = new Date()
): HistoryDateRange | undefined {
  const endDate = localDayClosedRangeMaxMs(now);

  switch (period) {
    case '30D':
      return {
        startDate: localDayKeyPlusCalendarDays(localDayStartMs(now), -30),
        endDate,
      };
    case '3M':
      return { startDate: localDayStartMs(subMonths(now, 3)), endDate };
    case '6M':
      return { startDate: localDayStartMs(subMonths(now, 6)), endDate };
    case '1Y':
      return { startDate: localDayStartMs(subYears(now, 1)), endDate };
    case 'ALL':
      return undefined;
  }
}
