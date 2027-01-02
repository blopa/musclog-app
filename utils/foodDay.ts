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

export function foodDayKeyRangeForLocalDate(date: Date, dayStartMinutes?: number): DayKeyRange {
  const key = utcDayKeyFromLocalDate(date);
  return foodDayKeyRange(key, key, { dayStartMinutes });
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
  return minutesOfDay(now) < dayStartMinutes
    ? localCalendarDayPlusDays(now, -1)
    : localCalendarDayDate(now);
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
  return now.getHours() >= fromHour || minutesOfDay(now) < dayStartMinutes;
}

export function foodDayDateTime(
  day: Date,
  time: Date = new Date(),
  dayStartMinutes: number = getDayStartMinutes()
): Date {
  const isAfterMidnight = minutesOfDay(time) < dayStartMinutes;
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
  const isPickedMidnight = minutesOfDay(time) < dayStartMinutes && !hasTimeOfDay(instant, timezone);

  return isPickedMidnight ? instant + 1 : instant;
}

export function consumedDateTimeOnFoodDay(
  day: Date,
  time?: Date,
  dayStartMinutes?: number
): ConsumedDateTime {
  return consumedDateTimeFromDate(foodDayDateTime(day, time, dayStartMinutes));
}
