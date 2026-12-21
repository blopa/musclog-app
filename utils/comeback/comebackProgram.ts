import { differenceInCalendarDays } from 'date-fns';

import { isComebackPaused } from '@/utils/comeback/comebackPause';
import {
  type BreakLength,
  type ComebackAnswers,
  type ComebackState,
  type ComebackWeekOutcome,
} from '@/utils/comeback/comebackState';
import { progressionRules } from '@/utils/rules/progression';

export const COMEBACK_RAMP_WEEKS = progressionRules.comeback.rampWeeks;

export function recommendedComebackWeeks(answers: ComebackAnswers): number {
  return answers.breakLength
    ? progressionRules.comeback.rampWeeksByBreakLength[answers.breakLength]
    : COMEBACK_RAMP_WEEKS;
}

export function isLongBreak(answers: ComebackAnswers): boolean {
  return (
    answers.breakLength !== undefined &&
    progressionRules.comeback.longBreakLengths.includes(answers.breakLength)
  );
}

export function outcomeMeetsTarget(outcome: ComebackWeekOutcome): boolean {
  return outcome.done >= outcome.target || outcome.reportedGoalMet === true;
}

export function outcomeAdvances(outcome: ComebackWeekOutcome): boolean {
  return outcome.attendanceCredited ?? outcomeMeetsTarget(outcome);
}

export function completedComebackWeeks(state: ComebackState): number {
  return Math.min(
    state.adaptive.durationWeeks,
    state.adaptive.outcomes.filter(outcomeAdvances).length
  );
}

export function latestComebackReview(
  state: ComebackState
): { startedAt: number; week: ComebackWeekOutcome } | null {
  const { startedAt } = state;
  if (
    state.status !== 'active' ||
    startedAt === null ||
    state.endedAt !== null ||
    isComebackPaused(state)
  ) {
    return null;
  }

  const week = state.adaptive.outcomes.at(-1);
  return week && week.feel === undefined && week.reviewedAt === undefined
    ? { startedAt, week }
    : null;
}

export const COMEBACK_MAX_LOAD_FACTOR = progressionRules.comeback.maxLoadFactor;

export type ComebackPhase = 'none' | 'ramp' | 'paused' | 'graduated' | 'maintenance' | 'ended';

export type WorkoutRamp = {
  loadFactor: number;
  targetRir: number;
  maxWorkingSets: number | null;
  week: number;
};

const BASE_LOAD_FACTOR: Record<BreakLength, number> = progressionRules.comeback.baseLoadFactor;
const DEFAULT_BREAK_LENGTH: BreakLength = progressionRules.comeback.defaultBreakLength;

const RAMP_TARGET_RIR: readonly number[] = progressionRules.comeback.rampTargetRir;
const RAMP_LOAD_STEP: readonly number[] = progressionRules.comeback.rampLoadStep;

export function comebackWeek(state: ComebackState): number | null {
  if (state.startedAt === null) {
    return null;
  }

  return Math.min(state.adaptive.durationWeeks + 1, completedComebackWeeks(state) + 1);
}

export function comebackPhase(state: ComebackState, today: number): ComebackPhase {
  if (state.status === 'none' || state.startedAt === null) {
    return 'none';
  }

  if (state.status === 'ended' || state.endedAt !== null) {
    return maintenanceWeek(state, today) === null ? 'ended' : 'maintenance';
  }

  if (isComebackPaused(state)) {
    return 'paused';
  }

  return completedComebackWeeks(state) >= state.adaptive.durationWeeks ? 'graduated' : 'ramp';
}

export function isComebackRamp(state: ComebackState, today: number): boolean {
  return comebackPhase(state, today) === 'ramp';
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function workoutRamp(
  answers: ComebackAnswers,
  week: number,
  duration = COMEBACK_RAMP_WEEKS
): WorkoutRamp | null {
  if (!Number.isInteger(week) || week < 1 || week > duration) {
    return null;
  }

  const index = Math.min(
    COMEBACK_RAMP_WEEKS - 1,
    Math.floor(((week - 1) * COMEBACK_RAMP_WEEKS) / duration)
  );
  const base = BASE_LOAD_FACTOR[answers.breakLength ?? DEFAULT_BREAK_LENGTH];
  const capFirstStage =
    answers.energy === 'low' || (duration > COMEBACK_RAMP_WEEKS && isLongBreak(answers));

  const maxWorkingSets =
    index === 0 && capFirstStage
      ? progressionRules.comeback.lowEnergyWeek1MaxWorkingSets
      : (progressionRules.comeback.maxWorkingSetsByWeek[index] ?? null);

  return {
    loadFactor: round2(Math.min(COMEBACK_MAX_LOAD_FACTOR, base + RAMP_LOAD_STEP[index])),
    targetRir: RAMP_TARGET_RIR[index],
    maxWorkingSets,
    week,
  };
}

export function currentWorkoutRamp(state: ComebackState, today: number): WorkoutRamp | null {
  if (!isComebackRamp(state, today)) {
    return null;
  }

  const week = comebackWeek(state);

  return week === null ? null : workoutRamp(state.answers, week, state.adaptive.durationWeeks);
}

export function beginMaintenance(state: ComebackState, now: number): ComebackState {
  return {
    ...state,
    status: 'ended',
    endedAt: now,
    support: { ...state.support, maintenanceAt: now },
  };
}

export function dismissMaintenance(state: ComebackState): ComebackState {
  return state.support
    ? { ...state, support: { ...state.support, maintenanceDismissed: true } }
    : state;
}

export const maintenanceWeeks = Math.ceil(progressionRules.comeback.maintenanceDays / 7);

export const offersMaintenanceReview = (week: number) =>
  week <= progressionRules.comeback.maintenanceEarlyReviewWeeks || week === maintenanceWeeks;

export function maintenanceWeek(state: ComebackState, now: number): number | null {
  const started = state.support.maintenanceAt;
  if (state.status !== 'ended' || started === undefined || state.support.maintenanceDismissed) {
    return null;
  }

  const days = differenceInCalendarDays(now, started);
  return days >= 0 && days < progressionRules.comeback.maintenanceDays
    ? Math.floor(days / 7) + 1
    : null;
}
