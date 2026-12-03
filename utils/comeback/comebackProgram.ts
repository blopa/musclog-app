import { differenceInCalendarDays } from 'date-fns';

import {
  type BreakLength,
  COMEBACK_CHECKPOINT_WEEKS,
  type ComebackAnswers,
  type ComebackCheckpointWeek,
  type ComebackState,
  MAX_WEEK_SHIFT,
} from '@/utils/comeback/comebackState';
import { progressionRules } from '@/utils/rules/progression';

export const COMEBACK_RAMP_WEEKS = progressionRules.comeback.rampWeeks;

export const COMEBACK_MAX_LOAD_FACTOR = progressionRules.comeback.maxLoadFactor;

export type ComebackPhase = 'none' | 'ramp' | 'graduated' | 'ended';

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

  return Math.max(1, calendarComebackWeek(state.startedAt, today) - state.weekShift);
}

export function comebackPhase(state: ComebackState, today: number): ComebackPhase {
  if (state.status === 'none' || state.startedAt === null) {
    return 'none';
  }

  if (state.status === 'ended' || state.endedAt !== null) {
    return 'ended';
  }

  const week = comebackWeek(state, today);

  return week !== null && week > COMEBACK_RAMP_WEEKS ? 'graduated' : 'ramp';
}

export function isComebackRamp(state: ComebackState, today: number): boolean {
  return comebackPhase(state, today) === 'ramp';
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function workoutRamp(answers: ComebackAnswers, week: number): WorkoutRamp | null {
  if (!Number.isInteger(week) || week < 1 || week > COMEBACK_RAMP_WEEKS) {
    return null;
  }

  const index = week - 1;
  const base = BASE_LOAD_FACTOR[answers.breakLength ?? DEFAULT_BREAK_LENGTH];
  const lowEnergy = answers.energy === 'low';

  const maxWorkingSets =
    week === 1 && lowEnergy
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

  return week === null ? null : workoutRamp(state.answers, week);
}

export function checkpointsDue(state: ComebackState, today: number): ComebackCheckpointWeek[] {
  if (state.status !== 'active' || state.startedAt === null || state.endedAt !== null) {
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
