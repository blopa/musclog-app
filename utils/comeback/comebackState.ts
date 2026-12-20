import { z } from 'zod';

import { TRACKING_FOCUSES, type TrackingFocus } from '@/constants/trackingFocus';
import { isRecord } from '@/utils/isRecord';
import { TRAINING_LOCATIONS, type TrainingLocation } from '@/utils/onboardingTraining';
import { COMEBACK_WEEK_BOUNDS, progressionRules } from '@/utils/rules/progression';

export const COMEBACK_STATUSES = ['none', 'active', 'ended'] as const;
export type ComebackStatus = (typeof COMEBACK_STATUSES)[number];

export type ComebackTrack = TrackingFocus;

export const BREAK_LENGTHS = ['under1m', '1to3m', '3to6m', 'over6m'] as const;
export type BreakLength = (typeof BREAK_LENGTHS)[number];

export const COMEBACK_START_CHOICES = ['ownPlan', 'shortPlan', 'chooseLater'] as const;
export type ComebackStartChoice = (typeof COMEBACK_START_CHOICES)[number];

export const COMEBACK_EATING = ['cook', 'mix', 'out', 'varies'] as const;
export type ComebackEating = (typeof COMEBACK_EATING)[number];

export const COMEBACK_TRACKING_DEPTHS = ['full', 'caloriesProtein', 'mealsOnly'] as const;
export type ComebackTrackingDepth = (typeof COMEBACK_TRACKING_DEPTHS)[number];

export const COMEBACK_NUTRITION_GOALS = ['regular', 'loseSlowly', 'rebuild', 'keep'] as const;
export type ComebackNutritionGoal = (typeof COMEBACK_NUTRITION_GOALS)[number];

export const COMEBACK_ENERGY = ['plenty', 'some', 'low'] as const;
export type ComebackEnergy = (typeof COMEBACK_ENERGY)[number];

export const COMEBACK_DEFICIT_DECISIONS = ['accepted', 'declined'] as const;
export type ComebackDeficitDecision = (typeof COMEBACK_DEFICIT_DECISIONS)[number];

export const COMEBACK_FEELS = ['easy', 'right', 'hard'] as const;
export type ComebackFeel = (typeof COMEBACK_FEELS)[number];

export const MIN_COMEBACK_DAYS_PER_WEEK = 1;
export const MAX_COMEBACK_DAYS_PER_WEEK = 4;
export const MAX_MINIMUM_DAYS = 120;

export const COMEBACK_GOAL_KINDS = ['workouts', 'foodDays'] as const;
export type ComebackGoalKind = (typeof COMEBACK_GOAL_KINDS)[number];

export type ComebackAnswers = {
  breakLength?: BreakLength;
  location?: TrainingLocation;
  daysPerWeek?: number;
  weekDays?: number[];
  time?: string;
  start?: ComebackStartChoice;
  eating?: ComebackEating;
  tracking?: ComebackTrackingDepth;
  nutritionGoal?: ComebackNutritionGoal;
  energy?: ComebackEnergy;
};

const weekOutcomeSchema = z.object({
  calendarWeek: z.number().int().positive(),
  goal: z.enum(COMEBACK_GOAL_KINDS),
  done: z.number().int().nonnegative(),
  target: z.number().int().positive().max(7),
  reportedGoalMet: z.literal(true).optional(),
  attendanceCredited: z.boolean().optional(),
  reviewedAt: z.number().optional(),
  feel: z.enum(COMEBACK_FEELS).optional(),
});

export type ComebackWeekOutcome = z.infer<typeof weekOutcomeSchema>;

export type AdaptiveComeback = {
  durationWeeks: number;
  outcomes: ComebackWeekOutcome[];
};

export type ComebackPause = { from: number; until: number | null };
export type ComebackSupport = {
  pauses: ComebackPause[];
  maintenanceAt?: number;
  maintenanceDismissed?: boolean;
};

export function parseComebackSupport(value: unknown): ComebackSupport | undefined {
  if (!value || typeof value !== 'object') {
    return undefined;
  }

  const raw = value as Record<string, unknown>;
  if (!Array.isArray(raw.pauses)) {
    return undefined;
  }

  const pauses: ComebackPause[] = [];
  for (const entry of raw.pauses) {
    if (!entry || typeof entry !== 'object') {
      break;
    }

    const { from, until } = entry as Record<string, unknown>;
    if (
      typeof from !== 'number' ||
      !Number.isFinite(from) ||
      (until !== null && (typeof until !== 'number' || !Number.isFinite(until) || until < from))
    ) {
      break;
    }

    const previous = pauses.at(-1);
    if (previous && (previous.until === null || previous.until > from)) {
      break;
    }

    pauses.push({ from, until });
  }

  return {
    pauses,
    ...(typeof raw.maintenanceAt === 'number' && Number.isFinite(raw.maintenanceAt)
      ? { maintenanceAt: raw.maintenanceAt }
      : {}),
    ...(raw.maintenanceDismissed === true ? { maintenanceDismissed: true } : {}),
  };
}

export type ComebackState = {
  adaptive: AdaptiveComeback;
  support: ComebackSupport;
  status: ComebackStatus;
  track: ComebackTrack;
  startedAt: number | null;
  baseBefore: number | null;
  endedAt: number | null;
  answers: ComebackAnswers;
  minimumDays: string[];
  offerDismissal: { at: number; lastActivityAt: number } | null;
  appliedTargets: { totalCalories: number; at: number } | null;
  deficitDecision: ComebackDeficitDecision | null;
  shortPlanId: string | null;
};

export const DEFAULT_COMEBACK_STATE: ComebackState = {
  adaptive: { durationWeeks: progressionRules.comeback.rampWeeks, outcomes: [] },
  support: { pauses: [] },
  status: 'none',
  track: 'both',
  startedAt: null,
  baseBefore: null,
  endedAt: null,
  answers: {},
  minimumDays: [],
  offerDismissal: null,
  appliedTargets: null,
  shortPlanId: null,
  deficitDecision: null,
};

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

function pick<T extends string>(allowed: readonly T[], value: unknown): T | undefined {
  return allowed.find((candidate) => candidate === value);
}

function finiteOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function parseAnswers(value: unknown): ComebackAnswers {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return {};
  }

  const raw = value as Record<string, unknown>;
  const answers: ComebackAnswers = {};

  const breakLength = pick(BREAK_LENGTHS, raw['breakLength']);
  if (breakLength) {
    answers.breakLength = breakLength;
  }

  const location = pick(TRAINING_LOCATIONS, raw['location']);
  if (location) {
    answers.location = location;
  }

  const days = raw['daysPerWeek'];
  if (typeof days === 'number' && Number.isFinite(days)) {
    answers.daysPerWeek = Math.min(
      MAX_COMEBACK_DAYS_PER_WEEK,
      Math.max(MIN_COMEBACK_DAYS_PER_WEEK, Math.round(days))
    );
  }

  const weekDays = raw['weekDays'];
  if (Array.isArray(weekDays)) {
    const unique = Array.from(
      new Set(
        weekDays.filter(
          (day): day is number =>
            typeof day === 'number' && Number.isInteger(day) && day >= 0 && day <= 6
        )
      )
    ).sort((a, b) => a - b);
    if (unique.length > 0) {
      answers.weekDays = unique;
    }
  }

  const time = raw['time'];
  if (typeof time === 'string' && TIME_PATTERN.test(time)) {
    answers.time = time;
  }

  const start = pick(COMEBACK_START_CHOICES, raw['start']);
  if (start) {
    answers.start = start;
  }

  const eating = pick(COMEBACK_EATING, raw['eating']);
  if (eating) {
    answers.eating = eating;
  }

  const tracking = pick(COMEBACK_TRACKING_DEPTHS, raw['tracking']);
  if (tracking) {
    answers.tracking = tracking;
  }

  const nutritionGoal = pick(COMEBACK_NUTRITION_GOALS, raw['nutritionGoal']);
  if (nutritionGoal) {
    answers.nutritionGoal = nutritionGoal;
  }

  const energy = pick(COMEBACK_ENERGY, raw['energy']);
  if (energy) {
    answers.energy = energy;
  }

  return answers;
}

function parseMinimumDays(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const days = Array.from(
    new Set(value.filter((day): day is string => typeof day === 'string' && DAY_PATTERN.test(day)))
  ).sort();

  return days.slice(-MAX_MINIMUM_DAYS);
}

function parseAppliedTargets(value: unknown): ComebackState['appliedTargets'] {
  if (typeof value !== 'object' || value === null) {
    return null;
  }

  const raw = value as Record<string, unknown>;
  const totalCalories = finiteOrNull(raw['totalCalories']);
  const at = finiteOrNull(raw['at']);

  return totalCalories !== null && at !== null ? { totalCalories, at } : null;
}

function parseDismissal(value: unknown): ComebackState['offerDismissal'] {
  if (typeof value !== 'object' || value === null) {
    return null;
  }

  const raw = value as Record<string, unknown>;
  const at = finiteOrNull(raw['at']);
  const lastActivityAt = finiteOrNull(raw['lastActivityAt']);

  return at !== null && lastActivityAt !== null ? { at, lastActivityAt } : null;
}

function parseAdaptive(value: unknown): AdaptiveComeback {
  const raw = isRecord(value) ? value : {};
  const duration = z
    .number()
    .int()
    .min(COMEBACK_WEEK_BOUNDS.min)
    .max(COMEBACK_WEEK_BOUNDS.max)
    .safeParse(raw['durationWeeks']);
  const outcomes: ComebackWeekOutcome[] = [];
  for (const entry of Array.isArray(raw['outcomes']) ? raw['outcomes'] : []) {
    const week = weekOutcomeSchema.safeParse(entry);
    if (!week.success || week.data.calendarWeek !== outcomes.length + 1) {
      break;
    }

    outcomes.push(week.data);
  }

  return {
    durationWeeks: duration.success ? duration.data : progressionRules.comeback.rampWeeks,
    outcomes,
  };
}

export function parseComebackState(raw: string | null | undefined): ComebackState {
  if (!raw) {
    return {
      ...DEFAULT_COMEBACK_STATE,
      adaptive: { ...DEFAULT_COMEBACK_STATE.adaptive, outcomes: [] },
      answers: {},
      minimumDays: [],
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return parseComebackState(null);
  }

  if (!isRecord(parsed)) {
    return parseComebackState(null);
  }

  return {
    adaptive: parseAdaptive(parsed['adaptive']),
    support: parseComebackSupport(parsed['support']) ?? { pauses: [] },
    status: pick(COMEBACK_STATUSES, parsed['status']) ?? 'none',
    track: pick(TRACKING_FOCUSES, parsed['track']) ?? DEFAULT_COMEBACK_STATE.track,
    startedAt: finiteOrNull(parsed['startedAt']),
    baseBefore: finiteOrNull(parsed['baseBefore']),
    endedAt: finiteOrNull(parsed['endedAt']),
    answers: parseAnswers(parsed['answers']),
    minimumDays: parseMinimumDays(parsed['minimumDays']),
    offerDismissal: parseDismissal(parsed['offerDismissal']),
    appliedTargets: parseAppliedTargets(parsed['appliedTargets']),
    deficitDecision: pick(COMEBACK_DEFICIT_DECISIONS, parsed['deficitDecision']) ?? null,
    shortPlanId:
      typeof parsed['shortPlanId'] === 'string' && parsed['shortPlanId'] !== ''
        ? parsed['shortPlanId']
        : null,
  };
}

export function serializeComebackState(state: ComebackState): string {
  return JSON.stringify(state);
}
