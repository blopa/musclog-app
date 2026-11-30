import type { WeeklyActivity } from '@/database/services/WeeklyReviewService';

export type ReviewHalfState = 'data' | 'weekOff' | 'first';

export function hasWeeklyActivity(activity: WeeklyActivity): boolean {
  return activity.workouts > 0 || activity.foodLogs > 0 || activity.weighIns > 0;
}

export function trainingHalfState(activity: WeeklyActivity): ReviewHalfState {
  if (activity.workouts > 0) {
    return 'data';
  }

  return activity.everWorkout ? 'weekOff' : 'first';
}

export function nutritionHalfState(activity: WeeklyActivity): ReviewHalfState {
  if (activity.foodLogs > 0) {
    return 'data';
  }

  return activity.everFood ? 'weekOff' : 'first';
}

export function shouldShowWeeklyReviewWelcome({
  seen,
  activity,
  viewingLatest,
}: {
  seen: boolean;
  activity: WeeklyActivity;
  viewingLatest: boolean;
}): boolean {
  return !seen && viewingLatest && hasWeeklyActivity(activity);
}
