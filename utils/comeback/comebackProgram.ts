import { differenceInCalendarDays } from 'date-fns';

import {
  type BreakLength,
  COMEBACK_CHECKPOINT_WEEKS,
  type ComebackAnswers,
  type ComebackCheckpointWeek,
  type ComebackState,
  type ComebackWeekOutcome,
  MAX_WEEK_SHIFT,
} from '@/utils/comeback/comebackState';
import { isComebackPaused, pausedDaysAt } from '@/utils/comeback/comebackSupport';
import { progressionRules } from '@/utils/rules/progression';

export const COMEBACK_RAMP_WEEKS = progressionRules.comeback.rampWeeks;

// These durations are product defaults, not medical recovery timetables.
export function recommendedComebackWeeks(answers: ComebackAnswers): number {
  return answers.breakLength
    ? progressionRules.comeback.rampWeeksByBreakLength[answers.breakLength]
    : COMEBACK_RAMP_WEEKS;
}

export function comebackDuration(state: ComebackState): number {
  return state.adaptive?.durationWeeks ?? COMEBACK_RAMP_WEEKS;
}

export function outcomeMeetsTarget(outcome: ComebackWeekOutcome): boolean {
  return (
    (outcome.workoutCount >= outcome.workoutTarget ||
      (outcome.workoutTarget > 0 && outcome.reportedGoalMet === true)) &&
    outcome.foodDays >= outcome.foodTarget
  );
}

export function outcomeAdvances(outcome: ComebackWeekOutcome): boolean {
  return outcome.attendanceCredited ?? outcomeMeetsTarget(outcome);
}

export function completedComebackWeeks(state: ComebackState): number {
  return state.adaptive
    ? Math.min(state.adaptive.durationWeeks, state.adaptive.outcomes.filter(outcomeAdvances).length)
    : 0;
}

export function latestComebackReview(state: ComebackState): ComebackWeekOutcome | null {
  if (
    state.status !== 'active' ||
    state.endedAt !== null ||
    isComebackPaused(state) ||
    !state.adaptive
  ) {
    return null;
  }

  const latest = state.adaptive.outcomes.at(-1);
  return latest && latest.feel === undefined ? latest : null;
}

export const COMEBACK_MAX_LOAD_FACTOR = progressionRules.comeback.maxLoadFactor;

export type ComebackPhase = 'none' | 'ramp' | 'paused' | 'graduated' | 'ended';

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

export function calendarComebackWeek(startedAt: number, today: number): number {
  return Math.floor(Math.max(0, differenceInCalendarDays(today, startedAt)) / 7) + 1;
}

export function comebackWeek(state: ComebackState, today: number): number | null {
  if (state.startedAt === null) {
    return null;
  }

  if (state.adaptive) {
    return Math.min(comebackDuration(state) + 1, completedComebackWeeks(state) + 1);
  }

  return Math.max(
    1,
    Math.floor(
      Math.max(0, differenceInCalendarDays(today, state.startedAt) - pausedDaysAt(state, today)) / 7
    ) +
      1 -
      state.weekShift
  );
}

export function comebackPhase(state: ComebackState, today: number): ComebackPhase {
  if (state.status === 'none' || state.startedAt === null) {
    return 'none';
  }

  if (state.status === 'ended' || state.endedAt !== null) {
    return 'ended';
  }

  if (isComebackPaused(state)) {
    return 'paused';
  }

  const week = comebackWeek(state, today);

  return week !== null && week > comebackDuration(state) ? 'graduated' : 'ramp';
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
  const lowEnergy = answers.energy === 'low';
  const longBreak =
    duration > COMEBACK_RAMP_WEEKS &&
    (answers.breakLength === '3to6m' || answers.breakLength === 'over6m');

  const maxWorkingSets =
    index === 0 && (lowEnergy || longBreak)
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

  const week = comebackWeek(state, today);

  return week === null ? null : workoutRamp(state.answers, week, comebackDuration(state));
}

export function checkpointsDue(state: ComebackState, today: number): ComebackCheckpointWeek[] {
  if (
    state.adaptive ||
    isComebackPaused(state) ||
    state.status !== 'active' ||
    state.startedAt === null ||
    state.endedAt !== null
  ) {
    return [];
  }

  const fullWeeks = Math.floor(Math.max(0, differenceInCalendarDays(today, state.startedAt)) / 7);
  const answered = new Set(
    state.checkpoints.filter((checkpoint) => checkpoint.feel !== undefined).map((c) => c.week)
  );

  return COMEBACK_CHECKPOINT_WEEKS.filter((week) => fullWeeks >= week && !answered.has(week));
}

export function weekShiftAfterCheckpoint(
  current: number,
  feel: 'easy' | 'right' | 'hard',
  week: ComebackCheckpointWeek
): number {
  if (feel !== 'hard' || week > COMEBACK_RAMP_WEEKS) {
    return current;
  }

  return Math.min(MAX_WEEK_SHIFT, current + 1);
}
