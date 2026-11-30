import type { YearInReview } from '@/utils/yearInReview/types';

type WorkoutDays = YearInReview['workoutDays'];
type NutritionDays = YearInReview['nutritionDays'];

const DAY_MS = 86_400_000;
const DAYS_PER_WEEK = 7;
const MONTHS_PER_YEAR = 12;

function mondayFirstWeekday(dayNumber: number): number {
  return (new Date(dayNumber * DAY_MS).getUTCDay() + 6) % DAYS_PER_WEEK;
}

function dayNumberOf(year: number, month: number, day: number): number {
  return Math.round(Date.UTC(year, month, day) / DAY_MS);
}

function dayNumberOfKey(key: string): number {
  const [year, month, day] = key.split('-').map(Number);
  return dayNumberOf(year, month - 1, day);
}

export function monthlySessions(workoutDays: WorkoutDays): number[] {
  const counts = new Array<number>(MONTHS_PER_YEAR).fill(0);
  for (const { day, value } of workoutDays) {
    counts[Number(day.slice(5, 7)) - 1] += value;
  }

  return counts;
}

export function monthlyLoggedDays(nutritionDays: YearInReview['nutritionDays']): number[] {
  const counts = new Array<number>(MONTHS_PER_YEAR).fill(0);
  for (const { day } of nutritionDays) {
    counts[Number(day.slice(5, 7)) - 1] += 1;
  }

  return counts;
}

export type YearWeekCell = 'empty' | 'trained' | 'longestRun';

export function yearWeekStrip(year: number, workoutDays: WorkoutDays): YearWeekCell[] {
  const firstDay = dayNumberOf(year, 0, 1);
  const lastDay = dayNumberOf(year, 11, 31);
  const firstMonday = firstDay - mondayFirstWeekday(firstDay);
  const weekCount = Math.floor((lastDay - firstMonday) / DAYS_PER_WEEK) + 1;

  const cells = new Array<YearWeekCell>(weekCount).fill('empty');
  for (const { day } of workoutDays) {
    const index = Math.floor((dayNumberOfKey(day) - firstMonday) / DAYS_PER_WEEK);
    if (index >= 0 && index < weekCount) {
      cells[index] = 'trained';
    }
  }

  let bestStart = -1;
  let bestLength = 0;
  let runStart = -1;
  for (let index = 0; index <= weekCount; index++) {
    if (cells[index] === 'trained') {
      runStart = runStart === -1 ? index : runStart;
    } else if (runStart !== -1) {
      if (index - runStart > bestLength) {
        bestStart = runStart;
        bestLength = index - runStart;
      }

      runStart = -1;
    }
  }

  for (let index = bestStart; index >= 0 && index < bestStart + bestLength; index++) {
    cells[index] = 'longestRun';
  }

  return cells;
}

export type YearCalendarDay = 'none' | 'food' | 'workout' | 'both';

export function calendarDayKind(trained: boolean, fed: boolean): YearCalendarDay {
  if (trained && fed) {
    return 'both';
  }

  if (trained) {
    return 'workout';
  }

  return fed ? 'food' : 'none';
}

export type YearCalendarMonth = {
  month: number;
  leadingBlanks: number;
  days: YearCalendarDay[];
};

export function yearCalendarMonths(
  year: number,
  workoutDays: WorkoutDays,
  nutritionDays: NutritionDays
): YearCalendarMonth[] {
  const trained = new Set(workoutDays.filter(({ value }) => value > 0).map(({ day }) => day));
  const fed = new Set(nutritionDays.filter(({ value }) => value > 0).map(({ day }) => day));

  return Array.from({ length: MONTHS_PER_YEAR }, (_, month) => {
    const firstDay = dayNumberOf(year, month, 1);
    const dayCount = dayNumberOf(year, month + 1, 1) - firstDay;
    const monthKey = `${year}-${String(month + 1).padStart(2, '0')}`;

    return {
      month,
      leadingBlanks: mondayFirstWeekday(firstDay),
      days: Array.from({ length: dayCount }, (__, index) => {
        const key = `${monthKey}-${String(index + 1).padStart(2, '0')}`;
        return calendarDayKind(trained.has(key), fed.has(key));
      }),
    };
  });
}
