import type { DayOfWeek } from '@/database/models/Schedule';

export const WEEKDAY_NAMES: DayOfWeek[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export function dayNameToIndex(dayName: DayOfWeek | string): number {
  return WEEKDAY_NAMES.indexOf(dayName as DayOfWeek);
}

export function indexToDayName(index: number): DayOfWeek {
  return (WEEKDAY_NAMES[index] || WEEKDAY_NAMES[0]) as DayOfWeek;
}

/**
 * `Notifications.scheduleNotificationAsync`'s `weekday`, which is 1 = Sunday … 7 = Saturday —
 * neither our Monday-first index nor JS `Date#getDay`.
 */
export function toExpoWeekday(dayIndex: number): number {
  return ((dayIndex + 1) % 7) + 1;
}

export function jsDayToWeekdayIndex(jsDay: number): number {
  return (jsDay + 6) % 7;
}
