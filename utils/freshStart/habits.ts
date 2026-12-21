import { addDays } from 'date-fns';

import { formatLocalCalendarDayIso, parseLocalCalendarDate } from '@/utils/calendarDate';
import { countDistinctDaysInRange } from '@/utils/dayCounts';
import type {
  FreshStartHabits,
  FreshStartTrack,
  FreshStartTrackHabit,
} from '@/utils/freshStart/types';
import { progressionRules } from '@/utils/rules/progression';
import { jsDayToWeekdayIndex } from '@/utils/weekdays';

const DAYS_PER_WEEK = 7;

export function freshStartLookback(seasonYear: number): { start: Date; end: Date } {
  const { lookbackEndDay, lookbackWeeks } = progressionRules.freshStart;
  const end = new Date(seasonYear, 11, lookbackEndDay);

  return { start: addDays(end, -(lookbackWeeks * DAYS_PER_WEEK - 1)), end };
}

function weeklyCounts(dayIsos: readonly string[], seasonYear: number): number[] {
  const { lookbackWeeks } = progressionRules.freshStart;
  const { start } = freshStartLookback(seasonYear);

  return Array.from({ length: lookbackWeeks }, (_, week) => {
    const first = formatLocalCalendarDayIso(addDays(start, week * DAYS_PER_WEEK));
    const last = formatLocalCalendarDayIso(
      addDays(start, week * DAYS_PER_WEEK + DAYS_PER_WEEK - 1)
    );

    return countDistinctDaysInRange(dayIsos, first, last);
  });
}

function assessTrack(track: FreshStartTrack, counts: number[]): FreshStartTrackHabit {
  const { establishedWeeks, suggestionMinWeeks } = progressionRules.freshStart;
  const { floor, cap } = progressionRules.freshStart[track];
  const daysPerEstablishedWeek =
    track === 'training'
      ? progressionRules.freshStart.trainingDaysPerEstablishedWeek
      : progressionRules.freshStart.foodDaysPerEstablishedWeek;
  const establishedCount = counts.filter((count) => count >= daysPerEstablishedWeek).length;
  const reachedInEnoughWeeks = [...counts].sort((a, b) => b - a)[suggestionMinWeeks - 1] ?? 0;

  return {
    established: establishedCount >= establishedWeeks,
    weeklyCounts: counts,
    suggestion: Math.min(cap, Math.max(floor, reachedInEnoughWeeks)),
    suggestionFromHistory: reachedInEnoughWeeks >= floor,
  };
}

export function assessHabits(input: {
  workoutDayIsos: readonly string[];
  foodDayIsos: readonly string[];
  seasonYear: number;
}): FreshStartHabits {
  return {
    training: assessTrack('training', weeklyCounts(input.workoutDayIsos, input.seasonYear)),
    food: assessTrack('food', weeklyCounts(input.foodDayIsos, input.seasonYear)),
  };
}

export function usualWeekdays(workoutDayIsos: readonly string[], count: number): number[] {
  const tally = new Array<number>(DAYS_PER_WEEK).fill(0);
  for (const iso of new Set(workoutDayIsos)) {
    tally[jsDayToWeekdayIndex(parseLocalCalendarDate(iso).getDay())] += 1;
  }

  return tally
    .map((hits, weekday) => ({ hits, weekday }))
    .filter((entry) => entry.hits > 0)
    .sort((a, b) => b.hits - a.hits || a.weekday - b.weekday)
    .slice(0, count)
    .map((entry) => entry.weekday)
    .sort((a, b) => a - b);
}
