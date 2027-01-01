import {
  combineLocalDateAndTime,
  type ConsumedDateTime,
  consumedDateTimeFromDate,
  type DayKeyRange,
  hasTimeOfDay,
  instantForDateTimeInTimezone,
  localCalendarDayDate,
  localCalendarDayPlusDays,
  MS_PER_SOLAR_DAY,
  timeOfDayMsInTimezone,
  TIMEZONE_QUERY_BUFFER_MS,
  utcDayKeyFromLocalDate,
  utcNormalizedDayKey,
} from '@/utils/calendarDate';
import { getDayStartMinutes } from '@/utils/dayStart';
import { parseTimezoneOffsetMinutes } from '@/utils/timezoneOffset';

const MS_PER_MINUTE = 60_000;
function wallClockMinutes(date: number, timezone: string | null | undefined): number {
  const offsetMinutes = timezone ? parseTimezoneOffsetMinutes(timezone) : null;
  if (offsetMinutes === null) {
    const local = new Date(date);
    return local.getHours() * 60 + local.getMinutes();
  }

  return Math.floor(timeOfDayMsInTimezone(date, timezone) / MS_PER_MINUTE);
}

export function foodDayKey(
  date: number,
  timezone: string | null | undefined,
  dayStartMinutes: number = getDayStartMinutes()
): number {
  const calendarKey = utcNormalizedDayKey(date, timezone);
  const belongsToPreviousDay =
    wallClockMinutes(date, timezone) < dayStartMinutes && hasTimeOfDay(date, timezone);

  return belongsToPreviousDay ? calendarKey - MS_PER_SOLAR_DAY : calendarKey;
}

export function foodDayKeyRange(
  startKey: number,
  endKey: number,
  opts?: { inclusiveEnd?: boolean; dayStartMinutes?: number }
): DayKeyRange {
  const inclusiveEnd = opts?.inclusiveEnd ?? true;
  const dayStartMinutes = opts?.dayStartMinutes ?? getDayStartMinutes();
  const includesKey = (key: number): boolean =>
    key >= startKey && (inclusiveEnd ? key <= endKey : key < endKey);
  const matches = (recordDate: number, timezone?: string | null): boolean =>
    includesKey(foodDayKey(recordDate, timezone, dayStartMinutes));

  return {
    lowerMs: startKey - TIMEZONE_QUERY_BUFFER_MS,
    upperMs: endKey + MS_PER_SOLAR_DAY + TIMEZONE_QUERY_BUFFER_MS + dayStartMinutes * MS_PER_MINUTE,
    includesKey,
    matches,
    filterRecords: (records) => records.filter((r) => matches(r.date, r.timezone)),
  };
}

export function foodDayKeyRangeForLocalDate(date: Date): DayKeyRange {
  const key = utcDayKeyFromLocalDate(date);
  return foodDayKeyRange(key, key);
}

export function foodDayDate(
  recordDate: number,
  timezone: string | null | undefined,
  dayStartMinutes: number = getDayStartMinutes()
): Date {
  const key = new Date(foodDayKey(recordDate, timezone, dayStartMinutes));
  return new Date(key.getUTCFullYear(), key.getUTCMonth(), key.getUTCDate());
}

export function foodToday(
  now: Date = new Date(),
  dayStartMinutes: number = getDayStartMinutes()
): Date {
  const minutes = now.getHours() * 60 + now.getMinutes();
  return minutes < dayStartMinutes ? localCalendarDayPlusDays(now, -1) : localCalendarDayDate(now);
}

export function foodTodayMs(now?: Date, dayStartMinutes?: number): number {
  return foodToday(now, dayStartMinutes).getTime();
}

export function foodDayEndMs(day: Date, dayStartMinutes: number = getDayStartMinutes()): number {
  const next = localCalendarDayPlusDays(day, 1);
  return new Date(
    next.getFullYear(),
    next.getMonth(),
    next.getDate(),
    0,
    dayStartMinutes
  ).getTime();
}

export function isFoodDayEvening(
  now: Date,
  fromHour: number,
  dayStartMinutes: number = getDayStartMinutes()
): boolean {
  return now.getHours() >= fromHour || now.getHours() * 60 + now.getMinutes() < dayStartMinutes;
}

export function foodDayDateTime(
  day: Date,
  time: Date = new Date(),
  dayStartMinutes: number = getDayStartMinutes()
): Date {
  const minutes = time.getHours() * 60 + time.getMinutes();
  const isAfterMidnight = minutes < dayStartMinutes;
  const calendarDay = isAfterMidnight ? localCalendarDayPlusDays(day, 1) : day;
  const combined = combineLocalDateAndTime(calendarDay, time);

  return isAfterMidnight && combined.getTime() === localCalendarDayDate(combined).getTime()
    ? new Date(combined.getTime() + 1)
    : combined;
}

export function foodDayInstantInTimezone(
  day: Date,
  time: Date,
  timezone: string | null | undefined,
  dayStartMinutes: number = getDayStartMinutes()
): number {
  const calendarDay = foodDayDateTime(day, time, dayStartMinutes);
  const instant = instantForDateTimeInTimezone(calendarDay, time, timezone);
  const isPickedMidnight =
    time.getHours() * 60 + time.getMinutes() < dayStartMinutes && !hasTimeOfDay(instant, timezone);

  return isPickedMidnight ? instant + 1 : instant;
}

export function consumedDateTimeOnFoodDay(
  day: Date,
  time?: Date,
  dayStartMinutes?: number
): ConsumedDateTime {
  return consumedDateTimeFromDate(foodDayDateTime(day, time, dayStartMinutes));
}
