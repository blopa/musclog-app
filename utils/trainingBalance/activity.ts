import { differenceInCalendarDays } from 'date-fns';

import { formatLocalCalendarDayIso } from '@/utils/calendarDate';
import { trainingRules } from '@/utils/rules/training';
import type {
  TrainingBalanceActivity,
  TrainingBalanceCardioEntry,
} from '@/utils/trainingBalance/types';

const MS_PER_MINUTE = 60_000;

export function isWithinRecentDays(at: number, now: number): boolean {
  const days = differenceInCalendarDays(now, at);

  return days >= 0 && days < trainingRules.trainingBalance.recentDays;
}

export function summarizeActivity(
  cardio: readonly TrainingBalanceCardioEntry[],
  now: number
): TrainingBalanceActivity | null {
  const { recentDays, activity } = trainingRules.trainingBalance;
  const recent = cardio.filter((entry) => isWithinRecentDays(entry.startedAt, now));

  if (recent.length === 0) {
    return null;
  }

  let minutes = 0;
  let weightedMinutes = 0;
  let distanceM = 0;
  const days = new Set<string>();

  for (const entry of recent) {
    const duration = Math.max(0, entry.completedAt - entry.startedAt) / MS_PER_MINUTE;
    minutes += duration;
    weightedMinutes += entry.activity === 'run' ? duration * activity.runMinuteWeight : duration;
    distanceM += entry.distanceM;
    days.add(formatLocalCalendarDayIso(new Date(entry.startedAt)));
  }

  return {
    sessions: recent.length,
    days: days.size,
    minutes,
    distanceM,
    weeklyMinutes: weightedMinutes / (recentDays / 7),
  };
}

export function activityBonus(activity: TrainingBalanceActivity | null): number {
  const { bonusPoints, weeklyMinutes } = trainingRules.trainingBalance.activity;

  return activity ? bonusPoints * Math.min(1, activity.weeklyMinutes / weeklyMinutes) : 0;
}
