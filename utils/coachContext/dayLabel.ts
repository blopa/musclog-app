import { formatLocalCalendarDayIso } from '@/utils/calendarDate';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function coachDayLabel(day: Date): string {
  return `${formatLocalCalendarDayIso(day)} ${WEEKDAYS[day.getDay()]}`;
}
