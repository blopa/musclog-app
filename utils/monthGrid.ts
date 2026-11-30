import {
  addDays,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  startOfMonth,
  startOfWeek,
} from 'date-fns';

export interface MonthGridDay {
  date: Date;
  inMonth: boolean;
}

export function monthGridDays(month: Date, weekStartsOn: 0 | 1 = 0): MonthGridDay[] {
  const first = startOfMonth(month);
  const last = endOfMonth(month);

  return eachDayOfInterval({
    start: startOfWeek(first, { weekStartsOn }),
    end: endOfWeek(last, { weekStartsOn }),
  }).map((date) => ({ date, inMonth: date >= first && date <= last }));
}

export function weekdayDates(reference: Date, weekStartsOn: 0 | 1 = 0): Date[] {
  const start = startOfWeek(reference, { weekStartsOn });

  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}
