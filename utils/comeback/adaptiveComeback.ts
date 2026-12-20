import { addDays, differenceInCalendarDays } from 'date-fns';

import { tracksWorkouts } from '@/constants/trackingFocus';
import {
  COMEBACK_RAMP_WEEKS,
  comebackDuration,
  comebackPhase,
  completedComebackWeeks,
  outcomeAdvances,
} from '@/utils/comeback/comebackProgram';
import type {
  ComebackFeel,
  ComebackState,
  ComebackWeekOutcome,
} from '@/utils/comeback/comebackState';
import {
  activeComebackDay,
  beginMaintenance,
  isComebackPaused,
  pausedDaysAt,
} from '@/utils/comeback/comebackSupport';
import { rampEndsAt } from '@/utils/comeback/comebackTransitions';
import { progressionRules } from '@/utils/rules/progression';

export function comebackWorkoutTarget(state: ComebackState): number {
  return tracksWorkouts(state.track)
    ? (state.answers.daysPerWeek ?? progressionRules.comeback.defaultWorkoutDays)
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
    : Math.max(
        0,
        Math.floor((differenceInCalendarDays(now, state.startedAt) - pausedDaysAt(state, now)) / 7)
      );
}

export function needsComebackReconciliation(
  state: ComebackState,
  now: number,
  refreshAttendance = false
): boolean {
  if (state.status !== 'active' || state.startedAt === null || state.endedAt !== null) {
    return false;
  }

  // Keep already-graduated legacy plans graduated; migrate unfinished ones.
  if (!state.adaptive) {
    return comebackPhase(state, now) === 'ramp' || isComebackPaused(state);
  }

  const outcomes = state.adaptive.outcomes;
  return (
    (refreshAttendance && outcomes.length > 0) ||
    (completedComebackWeeks(state) < state.adaptive.durationWeeks &&
      closedComebackWeeks(state, now) > outcomes.length)
  );
}

export function reconcileComebackWeeks(
  state: ComebackState,
  now: number,
  workoutAt: readonly number[],
  foodAt: readonly number[]
): ComebackState {
  if (!needsComebackReconciliation(state, now, true) || state.startedAt === null) {
    return state;
  }

  const adaptive = state.adaptive ?? {
    // Existing users keep the duration originally promised to them.
    durationWeeks: COMEBACK_RAMP_WEEKS,
    outcomes: [],
  };
  const closed = closedComebackWeeks(state, now);
  const workoutTarget = comebackWorkoutTarget(state);
  const foodTarget = comebackFoodTarget(state);
  const workouts = new Map<number, number>();
  const foodDays = new Map<number, Set<number>>();
  const dayFor = (at: number) => {
    if (at >= now) {
      return null;
    }

    const day = activeComebackDay(state, at);
    return day !== null && day >= 0 && day < closed * 7 ? day : null;
  };

  for (const at of workoutAt) {
    const day = dayFor(at);
    if (day === null) {
      continue;
    }

    const week = Math.floor(day / 7) + 1;
    workouts.set(week, (workouts.get(week) ?? 0) + 1);
  }

  for (const at of foodAt) {
    const day = dayFor(at);
    if (day === null) {
      continue;
    }

    const week = Math.floor(day / 7) + 1;
    const days = foodDays.get(week) ?? new Set<number>();
    days.add(day);
    foodDays.set(week, days);
  }

  const counts = (calendarWeek: number) => ({
    workoutCount: workouts.get(calendarWeek) ?? 0,
    foodDays: foodDays.get(calendarWeek)?.size ?? 0,
  });

  // Refresh edited or backfilled logs using each week's original targets.
  // Never take away an advancement the user has already seen.
  let changed = !state.adaptive;
  const outcomes = adaptive.outcomes.map((outcome) => {
    if (outcome.calendarWeek > closed) {
      return outcome;
    }

    const attendance = counts(outcome.calendarWeek);
    if (
      attendance.workoutCount === outcome.workoutCount &&
      attendance.foodDays === outcome.foodDays
    ) {
      return outcome;
    }

    changed = true;
    const updated = { ...outcome, ...attendance };
    return outcomeAdvances(outcome) && !outcomeAdvances(updated)
      ? { ...updated, attendanceCredited: true }
      : updated;
  });
  let completed = outcomes.filter(outcomeAdvances).length;
  for (
    let calendarWeek = outcomes.length + 1;
    calendarWeek <= closed && completed < adaptive.durationWeeks;
    calendarWeek++
  ) {
    const previousFeel = !state.adaptive
      ? state.checkpoints.find((checkpoint) => checkpoint.week === calendarWeek)?.feel
      : undefined;
    const outcome: ComebackWeekOutcome = {
      calendarWeek,
      ...counts(calendarWeek),
      workoutTarget,
      foodTarget,
      ...(previousFeel ? { feel: previousFeel } : {}),
      ...(state.adaptive ? {} : { attendanceCredited: calendarWeek > state.weekShift }),
    };
    outcomes.push(outcome);
    changed = true;
    if (outcomeAdvances(outcome)) {
      completed++;
    }
  }

  return changed ? { ...state, adaptive: { ...adaptive, outcomes } } : state;
}

export function settleGraduatedComeback(state: ComebackState, now: number): ComebackState {
  if (comebackPhase(state, now) !== 'graduated') {
    return state;
  }

  const graduatedAt = rampEndsAt(state, comebackDuration(state));
  const { graduationGraceDays } = progressionRules.comeback;
  return graduatedAt === null || now < addDays(new Date(graduatedAt), graduationGraceDays).getTime()
    ? state
    : beginMaintenance(state, graduatedAt);
}

// Feedback belongs to an exact plan and calendar week. It guides future training without undoing attendance.
export function answerAdaptiveComebackReview(
  state: ComebackState,
  startedAt: number,
  calendarWeek: number,
  feel: ComebackFeel,
  reviewedAt?: number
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
      outcomes: [
        ...state.adaptive.outcomes.slice(0, -1),
        { ...latest, feel, ...(reviewedAt !== undefined ? { reviewedAt } : {}) },
      ],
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
  if (
    !latest ||
    latest.calendarWeek !== calendarWeek ||
    latest.workoutTarget <= 0 ||
    latest.feel !== undefined ||
    latest.reportedGoalMet ||
    latest.workoutCount >= latest.workoutTarget
  ) {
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
