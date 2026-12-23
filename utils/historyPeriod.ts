import { subMonths, subYears } from 'date-fns';
import type { TFunction } from 'i18next';

import {
  localDayClosedRangeForLastCalendarDays,
  localDayClosedRangeMaxMs,
  localDayStartMs,
} from '@/utils/calendarDate';

export const HISTORY_PERIODS = ['7D', '30D', '90D', '6M', '1Y', 'ALL'] as const;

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
    case '7D':
      return localDayClosedRangeForLastCalendarDays(now, 7);
    case '30D':
      return localDayClosedRangeForLastCalendarDays(now, 30);
    case '90D':
      return localDayClosedRangeForLastCalendarDays(now, 90);
    case '6M':
      return { startDate: localDayStartMs(subMonths(now, 6)), endDate };
    case '1Y':
      return { startDate: localDayStartMs(subYears(now, 1)), endDate };
    case 'ALL':
      return undefined;
  }
}

export function historyPeriodLabel(period: HistoryPeriod, t: TFunction): string {
  return period === 'ALL' ? t('common.historyPeriod.all') : period;
}
