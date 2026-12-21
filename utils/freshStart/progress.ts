import { differenceInCalendarDays, isSameDay, startOfDay } from 'date-fns';

import { formatLocalCalendarDayIso } from '@/utils/calendarDate';
import { countDistinctDaysInRange } from '@/utils/dayCounts';
import { commitmentTracks } from '@/utils/freshStart/state';
import type {
  FreshStartProgress,
  FreshStartState,
  FreshStartTrack,
  FreshStartTrackProgress,
  FreshStartWindow,
} from '@/utils/freshStart/types';
import { calendarWeekBounds } from '@/utils/notificationPolicy';
import { jsDayToWeekdayIndex } from '@/utils/weekdays';

const DAYS_PER_WEEK = 7;

export type FreshStartProgressInput = {
  today: Date;
  state: FreshStartState;
  window: FreshStartWindow;
  workoutDayIsos: readonly string[];
  foodDayIsos: readonly string[];
};

function targetFor(state: FreshStartState, track: FreshStartTrack): number {
  return track === 'training' ? (state.training?.perWeek ?? 0) : (state.food?.daysPerWeek ?? 0);
}

function isBehind(input: {
  target: number;
  done: number;
  dayIndex: number;
  startIndex: number;
}): boolean {
  const { target, done, dayIndex, startIndex } = input;
  const remaining = target - done;
  const daysLeft = DAYS_PER_WEEK - dayIndex;
  if (remaining <= 0 || remaining > daysLeft) {
    return false;
  }

  const elapsed = dayIndex - startIndex;
  const expected = Math.ceil((target * elapsed) / (DAYS_PER_WEEK - startIndex));

  return done < expected;
}

export function freshStartProgress(input: FreshStartProgressInput): FreshStartProgress {
  const { state, window } = input;
  const today = startOfDay(input.today);
  const week = calendarWeekBounds(today);
  const weekFirst = formatLocalCalendarDayIso(week.start);
  const todayIso = formatLocalCalendarDayIso(today);
  const joinedDay = state.joinedAt === null ? today : startOfDay(new Date(state.joinedAt));
  const joinedIso = formatLocalCalendarDayIso(joinedDay);
  const dayIndex = jsDayToWeekdayIndex(today.getDay());
  const joinedThisWeek = differenceInCalendarDays(today, joinedDay) <= dayIndex;
  const startIndex = joinedThisWeek ? dayIndex - differenceInCalendarDays(today, joinedDay) : 0;

  const daysFor = (track: FreshStartTrack) =>
    track === 'training' ? input.workoutDayIsos : input.foodDayIsos;

  const tracks: FreshStartTrackProgress[] = commitmentTracks(state).map((track) => {
    const target = targetFor(state, track);
    const done = countDistinctDaysInRange(daysFor(track), weekFirst, todayIso);

    return { track, target, done, behind: isBehind({ target, done, dayIndex, startIndex }) };
  });

  return {
    tracks,
    isLastDay: isSameDay(today, window.joinedLastDay),
    totals: {
      training: countDistinctDaysInRange(daysFor('training'), joinedIso, todayIso),
      food: countDistinctDaysInRange(daysFor('food'), joinedIso, todayIso),
    },
  };
}
