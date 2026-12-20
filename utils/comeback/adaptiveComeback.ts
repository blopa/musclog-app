import { addDays, differenceInCalendarDays } from 'date-fns';

import { tracksWorkouts } from '@/constants/trackingFocus';
import { localDayStartFromUtcMs } from '@/utils/calendarDate';
import {
  COMEBACK_RAMP_WEEKS,
  comebackPhase,
  completedComebackWeeks,
  outcomeAdvances,
} from '@/utils/comeback/comebackProgram';
import type { ComebackFeel, ComebackState, ComebackWeekOutcome } from '@/utils/comeback/comebackState';
import { activeComebackDay, isComebackPaused, pausedDaysAt } from '@/utils/comeback/comebackSupport';
import { progressionRules } from '@/utils/rules/progression';

export function comebackWorkoutTarget(state: ComebackState): number {
  return tracksWorkouts(state.track)
    ? state.answers.daysPerWeek ?? progressionRules.comeback.defaultWorkoutDays
    : 0;
}

export function comebackFoodTarget(state: ComebackState): number {
  // Combined plans advance by training attendance, not food logging.
  return state.track === 'nutrition' ? progressionRules.comeback.nutritionLoggingDays : 0;
}

export function comebackWeekBounds(startedAt: number, calendarWeek: number) {
  return {
    start: addDays(new Date(startedAt), (calendarWeek - 1) * 7).getTime(),
    end: addDays(new Date(startedAt), calendarWeek * 7).getTime(),
  };
}

export function closedComebackWeeks(state: ComebackState, now: number): number {
  return state.startedAt === null
    ? 0
    : Math.max(0, Math.floor((differenceInCalendarDays(now, state.startedAt) - pausedDaysAt(state, now)) / 7));
}

export function needsComebackReconciliation(state: ComebackState, now: number): boolean {
  if (state.status !== 'active' || state.startedAt === null || state.endedAt !== null) {
    return false;
  }

  // Keep already-graduated legacy plans graduated; migrate unfinished ones.
  if (!state.adaptive) {
    return comebackPhase(state, now) === 'ramp' || isComebackPaused(state);
  }

  return completedComebackWeeks(state) < state.adaptive.durationWeeks &&
    closedComebackWeeks(state, now) > state.adaptive.outcomes.length;
}

export function reconcileComebackWeeks(
  state: ComebackState,
  now: number,
  workoutAt: readonly number[],
  foodAt: readonly number[]
): ComebackState {
  if (!needsComebackReconciliation(state, now) || state.startedAt === null) {
    return state;
  }

  const adaptive = state.adaptive ?? {
    // Existing users keep the duration originally promised to them.
    durationWeeks: COMEBACK_RAMP_WEEKS,
    outcomes: [],
  };
  const outcomes = [...adaptive.outcomes];
  let completed = outcomes.filter(outcomeAdvances).length;
  const closed = closedComebackWeeks(state, now);
  const workoutTarget = comebackWorkoutTarget(state);
  const foodTarget = comebackFoodTarget(state);
  const foodDays = [...new Set(foodAt.map(localDayStartFromUtcMs))];

  for (
    let calendarWeek = outcomes.length + 1;
    calendarWeek <= closed && completed < adaptive.durationWeeks;
    calendarWeek++
  ) {
    const inWeek = (at: number) => {
      const day = activeComebackDay(state, at);
      return day !== null && day >= (calendarWeek - 1) * 7 && day < calendarWeek * 7;
    };
    const previousFeel = !state.adaptive
      ? state.checkpoints.find((checkpoint) => checkpoint.week === calendarWeek)?.feel
      : undefined;
    const outcome: ComebackWeekOutcome = {
      calendarWeek,
      workoutCount: workoutAt.filter(inWeek).length,
      workoutTarget,
      foodDays: foodDays.filter(inWeek).length,
      foodTarget,
      ...(previousFeel ? { feel: previousFeel } : {}),
    };
    outcomes.push(outcome);
    if (outcomeAdvances(outcome)) {
      completed++;
    }
  }

  return { ...state, adaptive: { ...adaptive, outcomes } };
}

// Feedback belongs to an exact plan and calendar week. Duplicate or stale
// reviews cannot advance or hold the wrong week.
export function answerAdaptiveComebackReview(
  state: ComebackState,
  startedAt: number,
  calendarWeek: number,
  feel: ComebackFeel
): ComebackState {
  if (
    state.status !== 'active' ||
    state.endedAt !== null ||
    state.startedAt !== startedAt ||
    isComebackPaused(state) ||
    !state.adaptive
  ) {
    return state;
  }

  const latest = state.adaptive.outcomes.at(-1);
  if (!latest || latest.calendarWeek !== calendarWeek || latest.feel !== undefined) {
    return state;
  }

  return {
    ...state,
    adaptive: {
      ...state.adaptive,
      outcomes: [...state.adaptive.outcomes.slice(0, -1), { ...latest, feel }],
    },
  };
}

/** A user may meet their chosen attendance goal outside Musclog. Keep this
 * separate from measured workout counts, loads and training volume. */
export function confirmExternalAttendance(
  state: ComebackState,
  startedAt: number,
  calendarWeek: number
): ComebackState {
  if (
    state.status !== 'active' ||
    state.endedAt !== null ||
    state.startedAt !== startedAt ||
    isComebackPaused(state) ||
    !state.adaptive
  ) {
    return state;
  }

  const latest = state.adaptive.outcomes.at(-1);
  if (!latest || latest.calendarWeek !== calendarWeek || latest.workoutTarget <= 0 ||
      latest.feel !== undefined || latest.reportedGoalMet ||
      latest.workoutCount >= latest.workoutTarget) {
    return state;
  }

  return {
    ...state,
    adaptive: {
      ...state.adaptive,
      outcomes: [...state.adaptive.outcomes.slice(0, -1), { ...latest, reportedGoalMet: true }],
    },
  };
}
