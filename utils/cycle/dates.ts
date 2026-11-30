import { addDays } from 'date-fns';

export function addCalendarDays(ms: number, days: number): number {
  return addDays(new Date(ms), days).getTime();
}
