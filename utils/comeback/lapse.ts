import { differenceInCalendarDays } from 'date-fns';

import {
  DEFAULT_TRACKING_FOCUS,
  type TrackingFocus,
  tracksNutrition,
  tracksWorkouts,
} from '@/constants/trackingFocus';
import {
  type BreakLength,
  type ComebackState,
  type ComebackTrack,
} from '@/utils/comeback/comebackState';
import { progressionRules } from '@/utils/rules/progression';

export const COMEBACK_OFFER_MIN_GAP_DAYS = progressionRules.comeback.offerMinGapDays;
export const COMEBACK_OFFER_REMIND_AFTER_DAYS = 30;

export const COMEBACK_STALL_DAYS = 10;

export type LapseInput = {
  lastWorkoutAt: number | null;
  lastFoodAt: number | null;
  lastWeighInAt: number | null;
  everWorkout: boolean;
  everFood: boolean;
  now: number;
};

export type LapseResult = {
  workoutGapDays: number | null;
  foodGapDays: number | null;
  suggestedTrack: ComebackTrack | null;
  breakLength: BreakLength;
  lastActivityAt: number | null;
  lastWorkoutAt: number | null;
  lastFoodAt: number | null;
  lastWeighInAt: number | null;
  eligible: boolean;
};

function gapDays(last: number | null, now: number): number | null {
  return last === null ? null : Math.max(0, differenceInCalendarDays(now, last));
}

export function breakLengthForDays(days: number): BreakLength {
  if (days < 30) {
    return 'under1m';
  }

  if (days < 90) {
    return '1to3m';
  }

  if (days < 180) {
    return '3to6m';
  }

  return 'over6m';
}

export function detectLapse(
  input: LapseInput,
  focus: TrackingFocus = DEFAULT_TRACKING_FOCUS
): LapseResult {
  const workoutGapDays =
    tracksWorkouts(focus) && input.everWorkout ? gapDays(input.lastWorkoutAt, input.now) : null;
  const foodGapDays =
    tracksNutrition(focus) && input.everFood ? gapDays(input.lastFoodAt, input.now) : null;

  const workoutLapsed = workoutGapDays !== null && workoutGapDays >= COMEBACK_OFFER_MIN_GAP_DAYS;
  const foodLapsed = foodGapDays !== null && foodGapDays >= COMEBACK_OFFER_MIN_GAP_DAYS;

  let suggestedTrack: ComebackTrack | null = null;
  if (workoutLapsed && foodLapsed) {
    suggestedTrack = 'both';
  } else if (workoutLapsed) {
    suggestedTrack = 'workout';
  } else if (foodLapsed) {
    suggestedTrack = 'nutrition';
  }

  const activity = [
    tracksWorkouts(focus) ? input.lastWorkoutAt : null,
    tracksNutrition(focus) ? input.lastFoodAt : null,
    input.lastWeighInAt,
  ].filter((value): value is number => value !== null);
  const lastActivityAt = activity.length > 0 ? Math.max(...activity) : null;

  const lapsedGaps = [
    workoutLapsed ? workoutGapDays : null,
    foodLapsed ? foodGapDays : null,
  ].filter((value): value is number => value !== null);
  const longestGap = lapsedGaps.length > 0 ? Math.max(...lapsedGaps) : 0;

  return {
    workoutGapDays,
    foodGapDays,
    suggestedTrack,
    breakLength: breakLengthForDays(longestGap),
    lastActivityAt,
    lastWorkoutAt: input.lastWorkoutAt,
    lastFoodAt: input.lastFoodAt,
    lastWeighInAt: input.lastWeighInAt,
    eligible: suggestedTrack !== null,
  };
}

export function shouldOfferComeback(
  state: ComebackState,
  lapse: LapseResult,
  now: number
): boolean {
  if (!lapse.eligible || state.status === 'active') {
    return false;
  }

  const dismissal = state.offerDismissal;
  if (!dismissal) {
    return true;
  }

  const activeSinceDismissal =
    lapse.lastActivityAt !== null && lapse.lastActivityAt > dismissal.lastActivityAt;
  if (activeSinceDismissal) {
    return true;
  }

  return differenceInCalendarDays(now, dismissal.at) >= COMEBACK_OFFER_REMIND_AFTER_DAYS;
}

export function isComebackStalled(
  state: ComebackState,
  lapse: LapseResult,
  today: number
): boolean {
  if (state.status !== 'active' || state.startedAt === null || state.endedAt !== null) {
    return false;
  }

  const lastMinimum =
    state.minimumDays.length > 0 ? state.minimumDays[state.minimumDays.length - 1] : null;
  const lastMinimumAt = lastMinimum ? new Date(`${lastMinimum}T00:00:00`).getTime() : 0;
  const ownTrackActivityAt = Math.max(
    tracksWorkouts(state.track) ? (lapse.lastWorkoutAt ?? 0) : 0,
    tracksNutrition(state.track) ? (lapse.lastFoodAt ?? 0) : 0,
    lapse.lastWeighInAt ?? 0
  );
  const lastResumedAt = state.support.pauses.at(-1)?.until ?? 0;
  const lastShownUp = Math.max(state.startedAt, ownTrackActivityAt, lastMinimumAt, lastResumedAt);

  return differenceInCalendarDays(today, lastShownUp) >= COMEBACK_STALL_DAYS;
}

export function isComebackRunning(
  state: ComebackState,
  lapse: LapseResult | null,
  today: number
): boolean {
  return state.status === 'active' && !(lapse !== null && isComebackStalled(state, lapse, today));
}
