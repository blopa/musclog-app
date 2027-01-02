import {
  combineLocalDateAndTime,
  type ConsumedDateTime,
  consumedDateTimeFromDate,
  type DayKeyRange,
  dayKeyRange,
  hasTimeOfDay,
  instantForDateTimeInTimezone,
  localCalendarDayDate,
  localCalendarDayPlusDays,
  MS_PER_SOLAR_DAY,
  timeOfDayMsInTimezone,
  utcDayKeyFromLocalDate,
  utcNormalizedDayKey,
} from '@/utils/calendarDate';
import { getDayStartMinutes } from '@/utils/foodClock';
import { parseTimezoneOffsetMinutes } from '@/utils/timezoneOffset';

const MS_PER_MINUTE = 60_000;

const minutesOfDay = (date: Date): number => date.getHours() * 60 + date.getMinutes();

function wallClockMinutes(date: number, timezone: string | null | undefined): number {
  const offsetMinutes = timezone ? parseTimezoneOffsetMinutes(timezone) : null;
  if (offsetMinutes === null) {
    return minutesOfDay(new Date(date));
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
  const dayStartMinutes = opts?.dayStartMinutes ?? getDayStartMinutes();

  return dayKeyRange(startKey, endKey, {
    inclusiveEnd: opts?.inclusiveEnd,
    keyOf: (date, timezone) => foodDayKey(date, timezone, dayStartMinutes),
    upperPadMs: dayStartMinutes * MS_PER_MINUTE,
  });
}

export function foodDayKeyRangeForLocalDate(date: Date): DayKeyRange {
  const key = utcDayKeyFromLocalDate(date);
  return foodDayKeyRange(key, key);
}

export function foodDayDate(recordDate: number, timezone: string | null | undefined): Date {
  const key = new Date(foodDayKey(recordDate, timezone));
  return new Date(key.getUTCFullYear(), key.getUTCMonth(), key.getUTCDate());
}

export function foodToday(now: Date = new Date()): Date {
  return minutesOfDay(now) < getDayStartMinutes()
    ? localCalendarDayPlusDays(now, -1)
    : localCalendarDayDate(now);
}

export function foodTodayMs(now?: Date): number {
  return foodToday(now).getTime();
}

export function foodDayEndMs(day: Date): number {
  const next = localCalendarDayPlusDays(day, 1);
  return new Date(
    next.getFullYear(),
    next.getMonth(),
    next.getDate(),
    0,
    getDayStartMinutes()
  ).getTime();
}

export function isFoodDayEvening(now: Date, fromHour: number): boolean {
  return now.getHours() >= fromHour || minutesOfDay(now) < getDayStartMinutes();
}

const isAfterMidnight = (time: Date): boolean => minutesOfDay(time) < getDayStartMinutes();

function keepPickedMidnight(instant: number, time: Date, timezone?: string | null): number {
  return isAfterMidnight(time) && !hasTimeOfDay(instant, timezone) ? instant + 1 : instant;
}

export function foodDayDateTime(day: Date, time: Date = new Date()): Date {
  const calendarDay = isAfterMidnight(time) ? localCalendarDayPlusDays(day, 1) : day;

  return new Date(keepPickedMidnight(combineLocalDateAndTime(calendarDay, time).getTime(), time));
}

export function foodDayInstantInTimezone(
  day: Date,
  time: Date,
  timezone: string | null | undefined
): number {
  const instant = instantForDateTimeInTimezone(foodDayDateTime(day, time), time, timezone);

  return keepPickedMidnight(instant, time, timezone);
}

export function consumedDateTimeOnFoodDay(day: Date, time?: Date): ConsumedDateTime {
  return consumedDateTimeFromDate(foodDayDateTime(day, time));
}
