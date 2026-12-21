import type { FreshStartState, FreshStartWindow } from '@/utils/freshStart/types';
import {
  isSuppressed,
  type NotificationPreferences,
  reminderFireDate,
} from '@/utils/notificationPolicy';
import { jsDayToWeekdayIndex } from '@/utils/weekdays';

export const FRESH_START_REMINDER_HORIZON_DAYS = 7;

function localDay(year: number, month: number, date: number): Date {
  return new Date(year, month, date);
}

function calendarDayKey(date: Date): number {
  return localDay(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export function planFreshStartReminders(input: {
  now: Date;
  state: FreshStartState;
  window: FreshStartWindow | null;
  prefs: NotificationPreferences;
  trainedToday: boolean;
  horizonDays?: number;
}): Date[] {
  const { now, state, window, prefs, trainedToday } = input;
  const horizonDays = input.horizonDays ?? FRESH_START_REMINDER_HORIZON_DAYS;
  const training = state.training;

  if (
    state.status !== 'joined' ||
    training === null ||
    !training.remind ||
    training.weekdays.length === 0 ||
    state.joinedAt === null ||
    window === null ||
    window.seasonYear !== state.seasonYear
  ) {
    return [];
  }

  const joinedFrom = calendarDayKey(new Date(state.joinedAt));
  const joinedThrough = calendarDayKey(window.joinedLastDay);
  const dates: Date[] = [];

  for (let offset = 0; offset < horizonDays; offset += 1) {
    const day = localDay(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    const dayKey = calendarDayKey(day);

    if (dayKey < joinedFrom || dayKey > joinedThrough) {
      continue;
    }

    if (!training.weekdays.includes(jsDayToWeekdayIndex(day.getDay()))) {
      continue;
    }

    if (offset === 0 && trainedToday) {
      continue;
    }

    const date = reminderFireDate(day, training.time, 0);
    if (!date || date.getTime() <= now.getTime() || isSuppressed(date, prefs)) {
      continue;
    }

    dates.push(date);
  }

  return dates.sort((a, b) => a.getTime() - b.getTime());
}
