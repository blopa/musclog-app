import { z } from 'zod';

import {
  type DocumentParseError,
  type NormalizerError,
  readEnvelope,
  trimmedText,
} from '@/utils/externalDocument';
import { isRecord } from '@/utils/isRecord';
import { LB_TO_KG, parseImportNumber } from '@/utils/workoutImport/parseNumber';

export const PLAN_SCHEMA_ID = 'musclog-workout-plan';
export const PLAN_MAJOR = 1;
export const MAX_PLAN_BYTES = 64 * 1024;

export const PLAN_SITE_ORIGIN = 'https://musclog.app';
export const EXERCISE_CATALOGUE_PATH = '/data/exercises/v1.json';
export const PLAN_SCHEMA_PATH = `/schemas/workout-plan/v${PLAN_MAJOR}.json`;
export const PLAN_EXAMPLE_PATH = `/schemas/workout-plan/v${PLAN_MAJOR}.example.json`;
export const EXERCISE_CATALOGUE_URL = `${PLAN_SITE_ORIGIN}${EXERCISE_CATALOGUE_PATH}`;
export const PLAN_SCHEMA_URL = `${PLAN_SITE_ORIGIN}${PLAN_SCHEMA_PATH}`;
export const PLAN_EXAMPLE_URL = `${PLAN_SITE_ORIGIN}${PLAN_EXAMPLE_PATH}`;

export const TITLE_MAX = 80;
export const DESCRIPTION_MAX = 500;
export const WORKOUT_NAME_MAX = 60;
export const NOTES_MAX = 200;
export const SUPERSET_GROUP_MAX = 20;
export const SLUG_MAX = 100;
export const MAX_WORKOUTS = 7;
export const MAX_EXERCISES_PER_WORKOUT = 20;
export const SETS_RANGE = [1, 10] as const;
export const REPS_RANGE = [1, 100] as const;
export const REST_SECONDS_RANGE = [0, 600] as const;
export const WEIGHT_KG_MAX = 1000;
export const WEIGHT_LB_MAX = 2200;

export const PLAN_DIFFICULTIES = ['beginner', 'intermediate', 'advanced'] as const;
export type PlanDifficulty = (typeof PLAN_DIFFICULTIES)[number];

export const PLAN_WEEKDAYS = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
] as const;

const exerciseSchema = z.strictObject({
  exerciseSlug: z
    .string()
    .min(1)
    .max(SLUG_MAX)
    .describe(
      `A "slug" from ${EXERCISE_CATALOGUE_URL}, copied exactly. A name that is not in that list is only matched to an exercise the person created themselves.`
    ),
  sets: z
    .number()
    .int()
    .min(SETS_RANGE[0])
    .max(SETS_RANGE[1])
    .describe('Number of working sets. Warm-up sets are not part of a plan.'),
  reps: z
    .number()
    .int()
    .min(REPS_RANGE[0])
    .max(REPS_RANGE[1])
    .describe('Target reps per set. For a rep range, the top of it.'),
  minReps: z
    .number()
    .int()
    .min(REPS_RANGE[0])
    .max(REPS_RANGE[1])
    .describe('The bottom of a rep range, lower than "reps".')
    .optional(),
  weightKg: z
    .number()
    .positive()
    .max(WEIGHT_KG_MAX)
    .describe(
      'The working weight the person already uses for about these reps, in kilograms, the same for every set. For dumbbells, the weight of one. Only a figure they gave, never an estimate: without it Musclog suggests a weight. Leave it out for a bodyweight exercise and write any added weight in "notes".'
    )
    .optional(),
  weightLb: z
    .number()
    .positive()
    .max(WEIGHT_LB_MAX)
    .describe('Used instead of "weightKg" when the person gave the weight in pounds. Never both.')
    .optional(),
  restSeconds: z
    .number()
    .int()
    .min(REST_SECONDS_RANGE[0])
    .max(REST_SECONDS_RANGE[1])
    .describe('Rest after each set, in seconds.')
    .optional(),
  notes: z.string().max(NOTES_MAX).describe('A short cue for this exercise.').optional(),
  supersetGroup: z
    .string()
    .min(1)
    .max(SUPERSET_GROUP_MAX)
    .describe('The same short label, such as "A", on exercises done back to back.')
    .optional(),
});

const workoutSchema = z.strictObject({
  name: z.string().min(1).max(WORKOUT_NAME_MAX),
  exercises: z
    .array(exerciseSchema.meta({ not: { required: ['weightKg', 'weightLb'] } }))
    .min(1)
    .max(MAX_EXERCISES_PER_WORKOUT),
});

export const planDocumentSchema = z.strictObject({
  schema: z.literal(PLAN_SCHEMA_ID),
  version: z.literal(PLAN_MAJOR),
  source: z
    .literal('musclog')
    .describe('Reserved for workout links and files issued by Musclog. Leave it out otherwise.')
    .optional(),
  title: z.string().min(1).max(TITLE_MAX),
  description: z.string().max(DESCRIPTION_MAX).optional(),
  difficulty: z.enum(PLAN_DIFFICULTIES).optional(),
  weekdays: z
    .array(z.enum(PLAN_WEEKDAYS))
    .max(7)
    .describe(
      'Only for fixed training days. The workouts take these days in turn, so with more days than workouts they repeat, and with fewer the plan rotates without fixed days. Leave it out otherwise.'
    )
    .optional(),
  workouts: z.array(workoutSchema).min(1).max(MAX_WORKOUTS),
});

export type PlanDocument = z.infer<typeof planDocumentSchema>;

export type PlanExercise = {
  exerciseSlug: string;
  sets: number;
  reps: number;
  minReps?: number;
  weightKg?: number;
  restSeconds?: number;
  notes?: string;
  supersetGroup?: string;
};

export type PlanWorkout = {
  name?: string;
  exercises: PlanExercise[];
};

export type WorkoutPlanDraft = {
  source?: 'musclog';
  title: string;
  description?: string;
  difficulty?: PlanDifficulty;
  weekDays: number[];
  workouts: PlanWorkout[];
};

export type PlanParseError = DocumentParseError | 'invalidPlan' | 'noExercises';

export type NormalizedPlan =
  | {
      ok: true;
      plan: WorkoutPlanDraft;
      skippedExercises: number;
    }
  | {
      ok: false;
      error: NormalizerError<PlanParseError>;
    };

function toWholeNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.round(value);
  }

  if (typeof value === 'string' && /^\s*\d+(\.\d+)?\s*$/.test(value)) {
    return Math.round(Number(value));
  }

  return undefined;
}

function readReps(value: unknown): { reps?: number; minReps?: number } {
  if (typeof value === 'string') {
    const range = /^\s*(\d+)\s*[-–—]\s*(\d+)\s*$/.exec(value);
    if (range) {
      const low = Number(range[1]);
      const high = Number(range[2]);
      return low < high ? { reps: high, minReps: low } : { reps: low };
    }
  }

  return { reps: toWholeNumber(value) };
}

function readWeight(value: unknown, max: number): number | undefined {
  const weight = typeof value === 'string' ? parseImportNumber(value) : value;

  return typeof weight === 'number' && weight > 0 && weight <= max ? weight : undefined;
}

function readWeightKg(raw: Record<string, unknown>): number | undefined {
  const pounds = readWeight(raw.weightLb, WEIGHT_LB_MAX);

  return (
    readWeight(raw.weightKg, WEIGHT_KG_MAX) ??
    (pounds === undefined ? undefined : pounds * LB_TO_KG)
  );
}

function readExercise(raw: unknown): PlanExercise | null {
  if (!isRecord(raw)) {
    return null;
  }

  const { reps, minReps: rangeMin } = readReps(raw.reps);
  const candidate = {
    exerciseSlug: trimmedText(raw.exerciseSlug, SLUG_MAX),
    sets: toWholeNumber(raw.sets),
    reps,
    minReps: toWholeNumber(raw.minReps) ?? rangeMin,
    weightKg: readWeightKg(raw),
    restSeconds: toWholeNumber(raw.restSeconds),
    notes: trimmedText(raw.notes, NOTES_MAX),
    supersetGroup: trimmedText(raw.supersetGroup, SUPERSET_GROUP_MAX),
  };
  const parsed = exerciseSchema.safeParse(candidate);
  if (!parsed.success) {
    return null;
  }

  const { minReps, ...rest } = parsed.data;
  return minReps !== undefined && minReps < parsed.data.reps ? { ...rest, minReps } : rest;
}

function readWeekDays(value: unknown): number[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const indexes = value
    .map((day) =>
      typeof day === 'string'
        ? (PLAN_WEEKDAYS as readonly string[]).indexOf(day.trim().toLowerCase())
        : -1
    )
    .filter((index) => index >= 0);
  return Array.from(new Set(indexes)).sort((a, b) => a - b);
}

export function normalizeWorkoutPlan(parsed: unknown): NormalizedPlan {
  const envelope = readEnvelope(parsed, { schemaId: PLAN_SCHEMA_ID, major: PLAN_MAJOR });
  if (!envelope.ok) {
    return envelope;
  }

  const raw = envelope.record;

  const title = trimmedText(raw.title, TITLE_MAX);
  if (!title || !Array.isArray(raw.workouts) || raw.workouts.length === 0) {
    return { ok: false, error: 'invalidPlan' };
  }

  let skippedExercises = 0;
  const workouts: PlanWorkout[] = [];
  for (const rawWorkout of raw.workouts.slice(0, MAX_WORKOUTS)) {
    if (!isRecord(rawWorkout) || !Array.isArray(rawWorkout.exercises)) {
      continue;
    }

    const exercises: PlanExercise[] = [];
    for (const rawExercise of rawWorkout.exercises) {
      const exercise = readExercise(rawExercise);
      if (exercise && exercises.length < MAX_EXERCISES_PER_WORKOUT) {
        exercises.push(exercise);
      } else {
        skippedExercises += 1;
      }
    }

    if (exercises.length > 0) {
      workouts.push({ name: trimmedText(rawWorkout.name, WORKOUT_NAME_MAX), exercises });
    }
  }

  if (workouts.length === 0) {
    return { ok: false, error: 'noExercises' };
  }

  const difficulty = (PLAN_DIFFICULTIES as readonly unknown[]).includes(raw.difficulty)
    ? (raw.difficulty as PlanDifficulty)
    : undefined;

  return {
    ok: true,
    skippedExercises,
    plan: {
      title,
      ...(raw.source === 'musclog' ? { source: 'musclog' } : {}),
      description: trimmedText(raw.description, DESCRIPTION_MAX),
      difficulty,
      weekDays: readWeekDays(raw.weekdays),
      workouts,
    },
  };
}
