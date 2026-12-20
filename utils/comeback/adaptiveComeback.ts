import { addDays, differenceInCalendarDays } from 'date-fns';

import { tracksWorkouts } from '@/constants/trackingFocus';
import { beginMaintenance } from '@/utils/comeback/comebackMaintenance';
import { activeComebackDay, pausedDaysAt } from '@/utils/comeback/comebackPause';
import {
  comebackPhase,
  completedComebackWeeks,
  latestComebackReview,
  outcomeAdvances,
} from '@/utils/comeback/comebackProgram';
import type {
  ComebackFeel,
  ComebackGoalKind,
  ComebackState,
  ComebackWeekOutcome,
} from '@/utils/comeback/comebackState';
import { rampEndsAt } from '@/utils/comeback/comebackTransitions';
import { progressionRules } from '@/utils/rules/progression';

export function comebackWeekGoal(state: ComebackState): { goal: ComebackGoalKind; target: number } {
  return tracksWorkouts(state.track)
    ? {
        goal: 'workouts',
        target: state.answers.daysPerWeek ?? progressionRules.comeback.defaultWorkoutDays,
      }
    : { goal: 'foodDays', target: progressionRules.comeback.nutritionLoggingDays };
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

  const { outcomes, durationWeeks } = state.adaptive;
  return (
    (refreshAttendance && outcomes.length > 0) ||
    (completedComebackWeeks(state) < durationWeeks &&
      closedComebackWeeks(state, now) > outcomes.length)
  );
}

export function reconcileComebackWeeks(
  state: ComebackState,
  now: number,
  workoutAt: readonly number[],
  foodAt: readonly number[]
): ComebackState {
  if (!needsComebackReconciliation(state, now, true)) {
    return state;
  }

  const closed = closedComebackWeeks(state, now);
  const activeDay = (at: number) => {
    if (at >= now) {
      return null;
    }

    const day = activeComebackDay(state, at);
    return day !== null && day >= 0 && day < closed * 7 ? day : null;
  };

  const workouts = new Map<number, number>();
  for (const at of workoutAt) {
    const day = activeDay(at);
    if (day !== null) {
      const week = Math.floor(day / 7) + 1;
      workouts.set(week, (workouts.get(week) ?? 0) + 1);
    }
  }

  const foodDays = new Map<number, Set<number>>();
  for (const at of foodAt) {
    const day = activeDay(at);
    if (day !== null) {
      const week = Math.floor(day / 7) + 1;
      foodDays.set(week, (foodDays.get(week) ?? new Set<number>()).add(day));
    }
  }

  const done = (goal: ComebackGoalKind, week: number) =>
    goal === 'workouts' ? (workouts.get(week) ?? 0) : (foodDays.get(week)?.size ?? 0);

  let changed = false;
  const outcomes: ComebackWeekOutcome[] = state.adaptive.outcomes.map((outcome) => {
    const refreshed = done(outcome.goal, outcome.calendarWeek);
    if (outcome.calendarWeek > closed || refreshed === outcome.done) {
      return outcome;
    }

    changed = true;
    const updated = { ...outcome, done: refreshed };
    return outcomeAdvances(outcome) && !outcomeAdvances(updated)
      ? { ...updated, attendanceCredited: true }
      : updated;
  });

  let completed = outcomes.filter(outcomeAdvances).length;
  for (
    let calendarWeek = outcomes.length + 1;
    calendarWeek <= closed && completed < state.adaptive.durationWeeks;
    calendarWeek++
  ) {
    const { goal, target } = comebackWeekGoal(state);
    const outcome = { calendarWeek, goal, target, done: done(goal, calendarWeek) };
    outcomes.push(outcome);
    changed = true;
    if (outcomeAdvances(outcome)) {
      completed++;
    }
  }

  return changed ? { ...state, adaptive: { ...state.adaptive, outcomes } } : state;
}

export function settleGraduatedComeback(state: ComebackState, now: number): ComebackState {
  if (comebackPhase(state, now) !== 'graduated') {
    return state;
  }

  const graduatedAt = rampEndsAt(state, now);
  const { graduationGraceDays } = progressionRules.comeback;
  return graduatedAt === null || now < addDays(new Date(graduatedAt), graduationGraceDays).getTime()
    ? state
    : beginMaintenance(state, graduatedAt);
}

function changeReviewedWeek(
  state: ComebackState,
  startedAt: number,
  calendarWeek: number,
  change: (week: ComebackWeekOutcome) => ComebackWeekOutcome | null
): ComebackState {
  const review = latestComebackReview(state);
  if (review?.startedAt !== startedAt || review.week.calendarWeek !== calendarWeek) {
    return state;
  }

  const next = change(review.week);
  return next
    ? {
        ...state,
        adaptive: {
          ...state.adaptive,
          outcomes: [...state.adaptive.outcomes.slice(0, -1), next],
        },
      }
    : state;
}

export function answerAdaptiveComebackReview(
  state: ComebackState,
  startedAt: number,
  calendarWeek: number,
  feel: ComebackFeel | undefined,
  reviewedAt: number
): ComebackState {
  return changeReviewedWeek(state, startedAt, calendarWeek, (week) => ({
    ...week,
    reviewedAt,
    ...(feel ? { feel } : {}),
  }));
}

export function confirmExternalAttendance(
  state: ComebackState,
  startedAt: number,
  calendarWeek: number
): ComebackState {
  return changeReviewedWeek(state, startedAt, calendarWeek, (week) =>
    week.goal === 'workouts' && !week.reportedGoalMet && week.done < week.target
      ? { ...week, reportedGoalMet: true }
      : null
  );
}
