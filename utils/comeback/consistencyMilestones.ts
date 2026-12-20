import { tracksWorkouts } from '@/constants/trackingFocus';
import {
  comebackDuration,
  completedComebackWeeks,
  outcomeAdvances,
} from '@/utils/comeback/comebackProgram';
import type { ComebackState } from '@/utils/comeback/comebackState';

export type ConsistencyMilestone = {
  target: number;
  earned: boolean;
};

function milestones(total: number, targets: readonly number[]): ConsistencyMilestone[] {
  return [...new Set(targets)]
    .sort((a, b) => a - b)
    .map((target) => ({
      target,
      earned: total >= target,
    }));
}

/** Attendance already credited is cumulative, not a streak. */
export function comebackConsistency(
  state: ComebackState,
  activity: { workouts: number; foodDays: number }
) {
  const workout = tracksWorkouts(state.track);
  const duration = comebackDuration(state);
  const activityCount = workout ? activity.workouts : activity.foodDays;
  const outcomes = state.adaptive?.outcomes ?? [];
  const attendanceWeeks = outcomes.filter(outcomeAdvances).length;
  const programWeeks = Math.min(duration, completedComebackWeeks(state));
  return {
    workout,
    duration,
    activityCount,
    attendanceWeeks,
    programWeeks,
    activityMilestones: milestones(activityCount, [1, 5, 10, 20]),
    weekMilestones: milestones(attendanceWeeks, [1, Math.ceil(duration / 2), duration]),
  };
}
