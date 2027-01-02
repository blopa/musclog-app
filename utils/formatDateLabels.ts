import type { Locale } from 'date-fns';
import { format, isSameDay, isThisWeek, isToday, isYesterday, subDays } from 'date-fns';
import type { TFunction } from 'i18next';

export function formatMonthDay(date: Date | number, locale: Locale): string {
  return new Intl.DateTimeFormat(locale.code, { month: 'short', day: 'numeric' }).format(date);
}

export function formatRelativeDay(
  timestamp: number,
  t: TFunction,
  locale: Locale,
  olderPattern?: 'P' | 'PP',
  today: Date = new Date()
): string {
  const date = new Date(timestamp);
  if (isSameDay(date, today)) {
    return t('common.today');
  }

  if (isSameDay(date, subDays(today, 1))) {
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

export function formatMetricEntryDate(
  timestamp: number,
  t: TFunction,
  locale: Locale,
  showTime = true
): string {
  const date = new Date(timestamp);
  const time = format(date, 'p', { locale });
  const withTime = (day: string) => (showTime ? `${day}, ${time}` : day);

  if (isToday(date)) {
    return withTime(t('bodyMetrics.dateFormats.today'));
  }

  if (isYesterday(date)) {
    return withTime(t('bodyMetrics.dateFormats.yesterday'));
  }

  if (isThisWeek(date)) {
    return withTime(format(date, 'EEE', { locale }));
  }

  return withTime(formatMonthDay(date, locale));
}
