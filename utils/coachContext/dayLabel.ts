import { formatLocalCalendarDayIso } from '@/utils/calendarDate';
import { weekdayLabel } from '@/utils/weekdayLabel';

export function coachDayLabel(day: Date): string {
  return `${formatLocalCalendarDayIso(day)} ${weekdayLabel(day.getDay())}`;
}
