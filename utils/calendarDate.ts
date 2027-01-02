import type { Locale } from 'date-fns';
import { addDays, differenceInCalendarDays, format, getYear, parseISO, startOfDay } from 'date-fns';

import { DEFAULT_LANG } from '@/lang/lang';
import { getTimezoneAt } from '@/utils/timezone';
import { parseTimezoneOffsetMinutes } from '@/utils/timezoneOffset';

export const MS_PER_SOLAR_DAY = 24 * 60 * 60 * 1000;

export function parseLocalCalendarDate(isoDateOnly: string): Date {
  return parseISO(isoDateOnly);
}

export function localCalendarDayFromParam(param: string | string[] | undefined): Date {
  const value = Array.isArray(param) ? param[0] : param;
  if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const parsed = parseLocalCalendarDate(value);
    if (!Number.isNaN(parsed.getTime()) && formatLocalCalendarDayIso(parsed) === value) {
      return localCalendarDayDate(parsed);
    }
  }

  return localCalendarDayDate(new Date());
}

export function localDayStartMsFromIsoDateOnly(isoDateOnly: string): number {
  return localDayStartMs(parseLocalCalendarDate(isoDateOnly));
}

export function localDayStartMs(date: Date): number {
  return startOfDay(date).getTime();
}

export function localCalendarDayDate(date: Date): Date {
  return new Date(localDayStartMs(date));
}

export function localCalendarDayDateFromDayKeyMs(dayKeyMs: number): Date {
  return localCalendarDayDate(new Date(dayKeyMs));
}

export function localCalendarDayPlusDays(date: Date, deltaDays: number): Date {
  return localCalendarDayDate(addDays(date, deltaDays));
}

export function formatLocalCalendarDayIso(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export function getLocalCalendarYear(date: Date): number {
  return getYear(date);
}

export function formatLocalCalendarMonthKey(date: Date): string {
  return format(date, 'yyyy-MM');
}

export function formatLocalMonthYearLongFromMonthKey(monthKey: string, locale: Locale): string {
  return format(parseLocalCalendarDate(`${monthKey}-01`), 'MMMM yyyy', { locale });
}

export function formatLocalCalendarDayMmDdYyyy(date: Date | number): string {
  const d = typeof date === 'number' ? new Date(date) : date;
  return format(d, 'MM/dd/yyyy');
}

export function formatLocalCalendarMonthDayNumericIntl(
  date: Date | number,
  localeTag: string
): string {
  const d = typeof date === 'number' ? new Date(date) : date;
  return new Intl.DateTimeFormat(localeTag, { day: 'numeric', month: 'numeric' }).format(d);
}

export function formatLocalCalendarMonthDayShortIntl(
  date: Date | number,
  localeTag: string
): string {
  const d = typeof date === 'number' ? new Date(date) : date;
  return new Intl.DateTimeFormat(localeTag, { day: 'numeric', month: 'short' }).format(d);
}

export function formatLocalCalendarDayNumericIntl(date: Date | number, localeTag: string): string {
  const d = typeof date === 'number' ? new Date(date) : date;
  return new Intl.DateTimeFormat(localeTag, {
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
  }).format(d);
}

/**
 * @deprecated Prefer {@link formatLocalCalendarMonthDayNumericIntl} with `i18n.language`.
 * Kept as `en-US`-style numeric labels for tests and legacy call sites.
 */
export function formatLocalCalendarDayDdMm(date: Date | number, locale = DEFAULT_LANG): string {
  return formatLocalCalendarMonthDayNumericIntl(date, locale);
}

export function localDayStartFromUtcMs(ms: number): number {
  return startOfDay(new Date(ms)).getTime();
}

export function localNextDayStartMsFromDate(date: Date): number {
  return startOfDay(addDays(date, 1)).getTime();
}

export function localDayHalfOpenRange(date: Date): { start: number; nextStart: number } {
  const start = localDayStartMs(date);
  const nextStart = localNextDayStartMsFromDate(date);
  return { start, nextStart };
}

export function localDayClosedRangeMaxMs(date: Date): number {
  return localNextDayStartMsFromDate(date) - 1;
}

export function localDayKeyPlusCalendarDays(dayKeyMs: number, deltaDays: number): number {
  return localDayStartMs(addDays(new Date(dayKeyMs), deltaDays));
}

export function localDayClosedRangeForLastCalendarDays(
  now: Date,
  days: number
): { startDate: number; endDate: number } {
  const today = localDayStartMs(now);
  return {
    startDate: localDayKeyPlusCalendarDays(today, -(days - 1)),
    endDate: localDayClosedRangeMaxMs(now),
  };
}

export function localDayKeyPlusCalendarDaysFromNow(deltaDays: number): number {
  return localDayKeyPlusCalendarDays(localDayStartMs(new Date()), deltaDays);
}

export function dayStartInTimezone(ms: number, timezone?: string): number {
  const offsetMinutes = timezone ? parseTimezoneOffsetMinutes(timezone) : null;
  if (offsetMinutes === null) {
    return localDayStartFromUtcMs(ms);
  }

  const offsetMs = offsetMinutes * 60000;
  const local = new Date(ms + offsetMs);
  return Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - offsetMs;
}

export function isSameLocalCalendarDay(a: Date | number, b: Date | number): boolean {
  const ta = typeof a === 'number' ? localDayStartFromUtcMs(a) : localDayStartMs(a);
  const tb = typeof b === 'number' ? localDayStartFromUtcMs(b) : localDayStartMs(b);
  return ta === tb;
}

export function localCalendarWeekIndexSince(dateTs: number, rangeStartDayTs: number): number {
  const a = localDayStartFromUtcMs(dateTs);
  const b = localDayStartFromUtcMs(rangeStartDayTs);
  return Math.floor(differenceInCalendarDays(new Date(a), new Date(b)) / 7);
}

export const TIMEZONE_QUERY_BUFFER_MS = 14 * 60 * 60 * 1000;

export function utcNormalizedDayKey(
  recordDate: number,
  timezone: string | null | undefined
): number {
  const offsetMinutes = timezone ? parseTimezoneOffsetMinutes(timezone) : null;
  if (offsetMinutes === null) {
    const d = new Date(recordDate);
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  }

  const offsetMs = offsetMinutes * 60000;
  const shifted = new Date(recordDate + offsetMs);
  return Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate());
}

export function utcDayKeyFromLocalDate(date: Date): number {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
}

export interface DayKeyRange {
  lowerMs: number;
  upperMs: number;
  includesKey: (dayKey: number) => boolean;
  matches: (recordDate: number, timezone?: string | null) => boolean;
  filterRecords: <T extends { date: number; timezone?: string | null }>(records: T[]) => T[];
}

export function dayKeyRange(
  startKey: number,
  endKey: number,
  opts?: { inclusiveEnd?: boolean; keyOf?: typeof utcNormalizedDayKey; upperPadMs?: number }
): DayKeyRange {
  const inclusiveEnd = opts?.inclusiveEnd ?? true;
  const keyOf = opts?.keyOf ?? utcNormalizedDayKey;
  const includesKey = (key: number): boolean =>
    key >= startKey && (inclusiveEnd ? key <= endKey : key < endKey);
  const matches = (recordDate: number, timezone?: string | null): boolean =>
    includesKey(keyOf(recordDate, timezone));

  return {
    lowerMs: startKey - TIMEZONE_QUERY_BUFFER_MS,
    upperMs: endKey + MS_PER_SOLAR_DAY + TIMEZONE_QUERY_BUFFER_MS + (opts?.upperPadMs ?? 0),
    includesKey,
    matches,
    filterRecords: (records) => records.filter((r) => matches(r.date, r.timezone)),
  };
}

export function dayKeyRangeForLocalDate(date: Date): DayKeyRange {
  const key = utcDayKeyFromLocalDate(date);
  return dayKeyRange(key, key);
}

export function utcWeekIndex(utcDayKey: number, utcStartKey: number): number {
  return Math.floor((utcDayKey - utcStartKey) / (7 * MS_PER_SOLAR_DAY));
}

export function bucketPointsByUtcWeek<T extends { date: number; timezone?: string | null }>(
  points: T[],
  utcStartKey: number
): Map<number, T[]> {
  const map = new Map<number, T[]>();
  for (const p of points) {
    const week = utcWeekIndex(utcNormalizedDayKey(p.date, p.timezone), utcStartKey);
    const bucket = map.get(week);
    if (bucket) {
      bucket.push(p);
    } else {
      map.set(week, [p]);
    }
  }

  return map;
}

export function calendarDateFromRecordDay(
  recordDate: number,
  timezone: string | null | undefined
): Date {
  const dayKey = utcNormalizedDayKey(recordDate, timezone);
  const d = new Date(dayKey);
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

export function dayKeyForCalendarDateInTimezone(
  date: Date,
  timezone: string | null | undefined
): number {
  const offsetMinutes = timezone ? parseTimezoneOffsetMinutes(timezone) : null;
  if (offsetMinutes === null) {
    return localDayStartMs(date);
  }

  const offsetMs = offsetMinutes * 60000;
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - offsetMs;
}

const RECORDED_DAY_ROUNDING_TOLERANCE_MS = 3 * 60 * 60 * 1000;

export function localDayStartOfRecordedDay(
  recordDate: number,
  timezone: string | null | undefined
): number {
  const offsetMinutes = timezone ? parseTimezoneOffsetMinutes(timezone) : null;
  if (offsetMinutes === null) {
    return recordDate;
  }

  const shifted = recordDate + offsetMinutes * 60000;
  const nearestMidnight = Math.round(shifted / MS_PER_SOLAR_DAY) * MS_PER_SOLAR_DAY;
  const dayKey =
    Math.abs(shifted - nearestMidnight) <= RECORDED_DAY_ROUNDING_TOLERANCE_MS
      ? nearestMidnight
      : Math.floor(shifted / MS_PER_SOLAR_DAY) * MS_PER_SOLAR_DAY;
  const day = new Date(dayKey);

  return new Date(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate()).getTime();
}

export function clockTime(date: Date): string {
  return format(date, 'HH:mm');
}

export function combineLocalDateAndTime(dayDate: Date, timeDate: Date): Date {
  return new Date(
    dayDate.getFullYear(),
    dayDate.getMonth(),
    dayDate.getDate(),
    timeDate.getHours(),
    timeDate.getMinutes(),
    timeDate.getSeconds()
  );
}

export type ConsumedDateTime = {
  date: Date;
  timestamp: number;
  timezone: string;
};

export function consumedDateTimeFromDate(date: Date): ConsumedDateTime {
  const consumedAt = new Date(date.getTime());
  return {
    date: consumedAt,
    timestamp: consumedAt.getTime(),
    timezone: getTimezoneAt(consumedAt),
  };
}

export function consumedDateTimeOnDay(
  dayDate: Date,
  timeDate: Date = new Date()
): ConsumedDateTime {
  return consumedDateTimeFromDate(combineLocalDateAndTime(dayDate, timeDate));
}

export function legacyConsumedDateTime(rawDate: Date, fallbackTimeDate: Date): ConsumedDateTime {
  const hasTimeOfDay =
    rawDate.getHours() !== 0 ||
    rawDate.getMinutes() !== 0 ||
    rawDate.getSeconds() !== 0 ||
    rawDate.getMilliseconds() !== 0;

  return hasTimeOfDay
    ? consumedDateTimeFromDate(rawDate)
    : consumedDateTimeOnDay(rawDate, fallbackTimeDate);
}

export function instantForDateTimeInTimezone(
  dayDate: Date,
  timeDate: Date,
  timezone: string | null | undefined
): number {
  const offsetMinutes = timezone ? parseTimezoneOffsetMinutes(timezone) : null;
  if (offsetMinutes === null) {
    return combineLocalDateAndTime(dayDate, timeDate).getTime();
  }

  const offsetMs = offsetMinutes * 60000;
  return (
    Date.UTC(
      dayDate.getFullYear(),
      dayDate.getMonth(),
      dayDate.getDate(),
      timeDate.getHours(),
      timeDate.getMinutes(),
      timeDate.getSeconds()
    ) - offsetMs
  );
}

export function withCurrentTimeOnDay(dayDate: Date): Date {
  return combineLocalDateAndTime(dayDate, new Date());
}

export function timeOfDayMsInTimezone(ms: number, timezone?: string | null): number {
  const offsetMinutes = timezone ? parseTimezoneOffsetMinutes(timezone) : null;
  if (offsetMinutes === null) {
    return ms - localDayStartFromUtcMs(ms);
  }

  const offsetMs = offsetMinutes * 60000;
  return (((ms + offsetMs) % MS_PER_SOLAR_DAY) + MS_PER_SOLAR_DAY) % MS_PER_SOLAR_DAY;
}

const MAX_DST_SHIFT_MINUTES = 60;

export function hasTimeOfDay(ms: number, timezone?: string | null): boolean {
  if (timeOfDayMsInTimezone(ms, timezone) === 0) {
    return false;
  }

  const stampedOffset = timezone ? parseTimezoneOffsetMinutes(timezone) : null;
  const isStaleDstStamp =
    stampedOffset !== null &&
    ms === localDayStartFromUtcMs(ms) &&
    Math.abs(stampedOffset + new Date(ms).getTimezoneOffset()) <= MAX_DST_SHIFT_MINUTES;

  return !isStaleDstStamp;
}

export function wallClockDateInTimezone(ms: number, timezone?: string | null): Date {
  const recordingOffset = timezone ? parseTimezoneOffsetMinutes(timezone) : null;
  const instant = new Date(ms);
  if (recordingOffset === null || recordingOffset === -instant.getTimezoneOffset()) {
    return instant;
  }

  // Resolve the device offset at the recorded wall clock, not the original instant.
  // Those instants can be on opposite sides of a daylight-saving transition.
  const recorded = new Date(ms + recordingOffset * 60000);
  return new Date(
    recorded.getUTCFullYear(),
    recorded.getUTCMonth(),
    recorded.getUTCDate(),
    recorded.getUTCHours(),
    recorded.getUTCMinutes(),
    recorded.getUTCSeconds(),
    recorded.getUTCMilliseconds()
  );
}

export function formatTimeInTimezone(
  ms: number,
  timezone: string | null | undefined,
  localeTag: string
): string {
  const offsetMinutes = timezone ? parseTimezoneOffsetMinutes(timezone) : null;
  const displayDate = offsetMinutes !== null ? new Date(ms + offsetMinutes * 60000) : new Date(ms);

  return new Intl.DateTimeFormat(localeTag, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: offsetMinutes !== null ? 'UTC' : undefined,
  }).format(displayDate);
}

export function formatUtcNormalizedDayIntl(dayKeyMs: number, localeTag: string): string {
  return new Intl.DateTimeFormat(localeTag, {
    day: 'numeric',
    month: 'numeric',
    timeZone: 'UTC',
  }).format(dayKeyMs);
}

export function formatUtcNormalizedDayWithYearIntl(dayKeyMs: number, localeTag: string): string {
  return new Intl.DateTimeFormat(localeTag, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dayKeyMs);
}

export function formatUtcNormalizedDayWithWeekdayIntl(dayKeyMs: number, localeTag: string): string {
  return new Intl.DateTimeFormat(localeTag, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(dayKeyMs);
}

export function formatLocalInstantIntl(instantMs: number, localeTag: string): string {
  return new Intl.DateTimeFormat(localeTag, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(instantMs);
}

export function followTodayAfterRollover(
  selectedDayMs: number,
  previousTodayMs: number,
  todayMs: number
): Date | null {
  if (todayMs === previousTodayMs || selectedDayMs !== previousTodayMs) {
    return null;
  }

  return new Date(todayMs);
}
