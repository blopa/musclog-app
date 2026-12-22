import { addDays, startOfDay } from 'date-fns';

import type { FreshStartWindow } from '@/utils/freshStart/types';
import { progressionRules } from '@/utils/rules/progression';

const JANUARY = 0;
const DECEMBER = 11;
const MONDAY = 1;
const MAX_FIRST_MONDAY_SEARCH_DAY = 14;

export type FreshStartSeasonDays = Pick<
  FreshStartWindow,
  'start' | 'offerLastDay' | 'joinedLastDay'
>;

function offerLastDayOf(seasonYear: number): Date {
  const { firstMondayMinDay } = progressionRules.freshStart;
  for (let day = firstMondayMinDay; day <= MAX_FIRST_MONDAY_SEARCH_DAY; day += 1) {
    const candidate = new Date(seasonYear + 1, JANUARY, day);
    if (candidate.getDay() === MONDAY) {
      return candidate;
    }
  }

  throw new Error('no Monday found in the first two weeks of January');
}

export function freshStartSeasonDays(seasonYear: number): FreshStartSeasonDays {
  const { startDay, joinedDays } = progressionRules.freshStart;
  const offerLastDay = offerLastDayOf(seasonYear);

  return {
    start: new Date(seasonYear, DECEMBER, startDay),
    offerLastDay,
    joinedLastDay: addDays(offerLastDay, joinedDays),
  };
}

function seasonYearOf(day: Date): number | null {
  if (day.getMonth() === JANUARY) {
    return day.getFullYear() - 1;
  }

  if (day.getMonth() === DECEMBER && day.getDate() >= progressionRules.freshStart.startDay) {
    return day.getFullYear();
  }

  return null;
}

export function freshStartWindow(today: Date): FreshStartWindow | null {
  const day = startOfDay(today);
  const seasonYear = seasonYearOf(day);
  if (seasonYear === null) {
    return null;
  }

  const days = freshStartSeasonDays(seasonYear);
  if (day.getTime() < days.start.getTime() || day.getTime() > days.joinedLastDay.getTime()) {
    return null;
  }

  return {
    seasonYear,
    ...days,
    phase: day.getTime() <= days.offerLastDay.getTime() ? 'offer' : 'joinedOnly',
  };
}
