import type { Locale } from 'date-fns';
import { format, isThisWeek, isToday, isYesterday } from 'date-fns';
import type { TFunction } from 'i18next';

export function formatMonthDay(date: Date | number, locale: Locale): string {
  return new Intl.DateTimeFormat(locale.code, { month: 'short', day: 'numeric' }).format(date);
}

export function formatRelativeDay(
  timestamp: number,
  t: TFunction,
  locale: Locale,
  olderPattern?: 'P' | 'PP'
): string {
  const date = new Date(timestamp);
  if (isToday(date)) {
    return t('common.today');
  }

  if (isYesterday(date)) {
    return t('common.yesterday');
  }

  if (isThisWeek(date)) {
    return format(date, 'EEEE', { locale });
  }

  return olderPattern ? format(date, olderPattern, { locale }) : formatMonthDay(date, locale);
}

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

  return `${formatMonthDay(date, locale)}, ${time}`;
}
