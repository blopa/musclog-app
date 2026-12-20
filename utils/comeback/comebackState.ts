import { TRACKING_FOCUSES, type TrackingFocus } from '@/constants/trackingFocus';
import { type ComebackSupport, parseComebackSupport } from '@/utils/comeback/comebackSupport';
import { TRAINING_LOCATIONS, type TrainingLocation } from '@/utils/onboardingTraining';
import { progressionRules } from '@/utils/rules/progression';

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

export const COMEBACK_CHECKPOINT_WEEKS = [2, 4, 8, 12] as const;
export type ComebackCheckpointWeek = (typeof COMEBACK_CHECKPOINT_WEEKS)[number];

export const COMEBACK_FEELS = ['easy', 'right', 'hard'] as const;
export type ComebackFeel = (typeof COMEBACK_FEELS)[number];

export const MIN_COMEBACK_DAYS_PER_WEEK = 1;
export const MAX_COMEBACK_DAYS_PER_WEEK = 4;
export const MAX_WEEK_SHIFT = progressionRules.comeback.maxWeekShift;
const MAX_MINIMUM_DAYS = 120;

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

export type ComebackCheckpoint = {
  week: ComebackCheckpointWeek;
  at: number;
  feel?: ComebackFeel;
};

export type ComebackWeekOutcome = {
  calendarWeek: number;
  workoutCount: number;
  workoutTarget: number;
  reportedGoalMet?: boolean;
  attendanceCredited?: boolean;
  reviewedAt?: number;
  foodDays: number;
  foodTarget: number;
  feel?: ComebackFeel;
};

export type AdaptiveComeback = {
  durationWeeks: number;
  outcomes: ComebackWeekOutcome[];
};

export type ComebackState = {
  adaptive?: AdaptiveComeback;
  support?: ComebackSupport;
  status: ComebackStatus;
  track: ComebackTrack;
  startedAt: number | null;
  baseBefore: number | null;
  endedAt: number | null;
  weekShift: number;
  answers: ComebackAnswers;
  checkpoints: ComebackCheckpoint[];
  minimumDays: string[];
  offerDismissal: { at: number; lastActivityAt: number } | null;
  appliedTargets: { totalCalories: number; at: number } | null;
  deficitDecision: ComebackDeficitDecision | null;
  shortPlanId: string | null;
};

export const DEFAULT_COMEBACK_STATE: ComebackState = {
  status: 'none',
  track: 'both',
  startedAt: null,
  baseBefore: null,
  endedAt: null,
  weekShift: 0,
  answers: {},
  checkpoints: [],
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

function parseCheckpoints(value: unknown): ComebackCheckpoint[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const byWeek = new Map<ComebackCheckpointWeek, ComebackCheckpoint>();
  for (const entry of value) {
    if (typeof entry !== 'object' || entry === null) {
      continue;
    }

    const raw = entry as Record<string, unknown>;
    const week = COMEBACK_CHECKPOINT_WEEKS.find((candidate) => candidate === raw['week']);
    const at = finiteOrNull(raw['at']);
    if (week === undefined || at === null) {
      continue;
    }

    const feel = pick(COMEBACK_FEELS, raw['feel']);
    byWeek.set(week, feel ? { week, at, feel } : { week, at });
  }

  return Array.from(byWeek.values()).sort((a, b) => a.week - b.week);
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

function parseAdaptive(value: unknown): AdaptiveComeback | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return undefined;
  }

  const raw = value as Record<string, unknown>;
  const durationWeeks = raw['durationWeeks'];
  if (
    typeof durationWeeks !== 'number' ||
    !Number.isInteger(durationWeeks) ||
    durationWeeks < 4 ||
    durationWeeks > 12 ||
    !Array.isArray(raw['outcomes'])
  ) {
    return undefined;
  }

  const outcomes: ComebackWeekOutcome[] = [];
  for (const entry of raw['outcomes']) {
    if (typeof entry !== 'object' || entry === null) {
      break;
    }

    const week = entry as Record<string, unknown>;
    const { calendarWeek, workoutCount, workoutTarget, foodDays, foodTarget } = week;
    if (
      calendarWeek !== outcomes.length + 1 ||
      typeof workoutCount !== 'number' ||
      !Number.isInteger(workoutCount) ||
      workoutCount < 0 ||
      typeof workoutTarget !== 'number' ||
      !Number.isInteger(workoutTarget) ||
      workoutTarget < 0 ||
      workoutTarget > 4 ||
      typeof foodDays !== 'number' ||
      !Number.isInteger(foodDays) ||
      foodDays < 0 ||
      foodDays > 7 ||
      typeof foodTarget !== 'number' ||
      !Number.isInteger(foodTarget) ||
      foodTarget < 0 ||
      foodTarget > 7 ||
      (workoutTarget === 0 && foodTarget === 0)
    ) {
      break;
    }

    const feel = pick(COMEBACK_FEELS, week['feel']);
    outcomes.push({
      calendarWeek,
      workoutCount,
      workoutTarget,
      foodDays,
      foodTarget,
      ...(week['reportedGoalMet'] === true && workoutTarget > 0 ? { reportedGoalMet: true } : {}),
      ...(typeof week['attendanceCredited'] === 'boolean'
        ? { attendanceCredited: week['attendanceCredited'] }
        : {}),
      ...(feel && typeof week['reviewedAt'] === 'number' && Number.isFinite(week['reviewedAt'])
        ? { reviewedAt: week['reviewedAt'] }
        : {}),
      ...(feel ? { feel } : {}),
    });
  }

  return { durationWeeks, outcomes };
}

export function parseComebackState(raw: string | null | undefined): ComebackState {
  if (!raw) {
    return { ...DEFAULT_COMEBACK_STATE, answers: {}, checkpoints: [], minimumDays: [] };
  }

  let parsed: Record<string, unknown>;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      return parseComebackState(null);
    }

    parsed = value as Record<string, unknown>;
  } catch {
    return parseComebackState(null);
  }

  const status = pick(COMEBACK_STATUSES, parsed['status']) ?? 'none';
  const shift = finiteOrNull(parsed['weekShift']);
  const adaptive = parseAdaptive(parsed['adaptive']);
  const support = parseComebackSupport(parsed['support']);

  return {
    ...(adaptive ? { adaptive } : {}),
    ...(support ? { support } : {}),
    status,
    track: pick(TRACKING_FOCUSES, parsed['track']) ?? DEFAULT_COMEBACK_STATE.track,
    startedAt: finiteOrNull(parsed['startedAt']),
    baseBefore: finiteOrNull(parsed['baseBefore']),
    endedAt: finiteOrNull(parsed['endedAt']),
    weekShift: shift === null ? 0 : Math.min(MAX_WEEK_SHIFT, Math.max(0, Math.round(shift))),
    answers: parseAnswers(parsed['answers']),
    checkpoints: parseCheckpoints(parsed['checkpoints']),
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
