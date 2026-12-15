import { type TrackingFocus, tracksNutrition, tracksWorkouts } from '@/constants/trackingFocus';
import type { WeeklyActivity } from '@/database/services/WeeklyReviewService';

export type ReviewHalfState = 'data' | 'weekOff' | 'first';

export type WeeklyReviewHalvesInput = {
  everWorkout: boolean;
  hasGoal: boolean;
  intuitive: boolean;
};

export type WeeklyReviewHalves = {
  training: boolean;
  nutrition: boolean;
};

export function weeklyReviewHalves(
  focus: TrackingFocus,
  status: WeeklyReviewHalvesInput
): WeeklyReviewHalves {
  return {
    training: tracksWorkouts(focus) && status.everWorkout,
    nutrition: tracksNutrition(focus) && status.hasGoal && !status.intuitive,
  };
}

export function hasWeeklyActivity(activity: WeeklyActivity, focus: TrackingFocus): boolean {
  return (
    (tracksWorkouts(focus) && activity.workouts > 0) ||
    (tracksNutrition(focus) && activity.foodLogs > 0) ||
    activity.weighIns > 0
  );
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
  focus,
}: {
  seen: boolean;
  activity: WeeklyActivity;
  viewingLatest: boolean;
  focus: TrackingFocus;
}): boolean {
  return !seen && viewingLatest && hasWeeklyActivity(activity, focus);
}
