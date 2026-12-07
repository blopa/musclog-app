import type { Locale } from 'date-fns';
import { format, isThisWeek, isToday, isYesterday } from 'date-fns';
import type { TFunction } from 'i18next';

export function formatDateRangeLabel(start: Date, end: Date, locale: Locale): string {
  const startLabel = format(start, 'PP', { locale });
  const endLabel = format(end, 'PP', { locale });

  return startLabel === endLabel ? startLabel : `${startLabel} - ${endLabel}`;
}

export function formatMetricEntryDate(timestamp: number, t: TFunction, locale: Locale): string {
  const date = new Date(timestamp);
  const time = format(date, 'p', { locale });

  if (isToday(date)) {
    return `${t('bodyMetrics.dateFormats.today')}, ${time}`;
  }

  if (isYesterday(date)) {
    return `${t('bodyMetrics.dateFormats.yesterday')}, ${time}`;
  }

  if (isThisWeek(date)) {
    return `${format(date, 'EEE', { locale })}, ${time}`;
  }

  return `${format(date, 'MMM d', { locale })}, ${time}`;
}
