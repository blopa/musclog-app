import { z } from 'zod';

import type { MuscleGroup } from '@/database/models/Exercise';
import { MUSCLE_GROUP_FAMILY } from '@/database/models/muscleGroupFamily';
import { EQUIPMENT_TYPES } from '@/utils/gym';
import { MAX_IMPORT_REPS, MAX_IMPORT_WEIGHT_KG } from '@/utils/workoutImport/parseNumber';

export const WORKOUT_BUILDER_LIMITS = {
  workouts: 7,
  exercisesPerWorkout: 20,
  setsPerExercise: 10,
  nameLength: 100,
  notesLength: 1000,
  groupLength: 20,
  maxReps: MAX_IMPORT_REPS,
  maxWeightKg: MAX_IMPORT_WEIGHT_KG,
  maxRestSeconds: 3600,
} as const;

const LIMITS = WORKOUT_BUILDER_LIMITS;

const identifier = z
  .string()
  .max(160)
  .refine((value) => value.trim().length > 0);

const name = z.string().max(LIMITS.nameLength);

const uniqueIds = (items: readonly { id: string }[]) =>
  new Set(items.map((item) => item.id)).size === items.length;

const setSchema = z.object({
  reps: z.number().int().min(0).max(LIMITS.maxReps),
  weightKg: z.number().min(0).max(LIMITS.maxWeightKg).optional(),
  restSeconds: z.number().int().min(0).max(LIMITS.maxRestSeconds).optional(),
});

const exerciseSchema = z.object({
  id: identifier,
  slug: identifier.optional(),
  name,
  equipment: z.enum(EQUIPMENT_TYPES).optional(),
  muscle: z.enum(Object.keys(MUSCLE_GROUP_FAMILY) as MuscleGroup[]).optional(),
  sets: z.array(setSchema).max(LIMITS.setsPerExercise),
  notes: z.string().max(LIMITS.notesLength),
  group: z.string().max(LIMITS.groupLength).optional(),
});

const workoutSchema = z.object({
  id: identifier,
  name,
  /** Musclog weekday indices: Monday = 0, Sunday = 6. */
  days: z
    .array(z.number().int().min(0).max(6))
    .max(7)
    .transform((days) => [...new Set(days)]),
  exercises: z.array(exerciseSchema).max(LIMITS.exercisesPerWorkout).refine(uniqueIds),
});

export const workoutBuilderDraftSchema = z
  .object({
    name,
    mode: z.enum(['workout', 'weekly', 'rotation']),
    workouts: z.array(workoutSchema).min(1).max(LIMITS.workouts).refine(uniqueIds),
  })
  .refine((draft) => draft.mode !== 'workout' || draft.workouts.length === 1);

export type WorkoutBuilderDraft = z.infer<typeof workoutBuilderDraftSchema>;
export type WorkoutBuilderWorkout = WorkoutBuilderDraft['workouts'][number];
export type WorkoutBuilderExercise = WorkoutBuilderWorkout['exercises'][number];
export type WorkoutBuilderSet = WorkoutBuilderExercise['sets'][number];

export type WorkoutBuilderIssue =
  | {
      code:
        | 'outOfRange'
        | 'workoutName'
        | 'planName'
        | 'eachWorkoutName'
        | 'addExercise'
        | 'incompleteExercise';
    }
  | { code: 'addExerciseTo' | 'chooseDay' | 'unknownExercise'; name: string };

export class WorkoutBuilderError extends Error {
  constructor(readonly issue: WorkoutBuilderIssue) {
    super(issue.code);
    this.name = 'WorkoutBuilderError';
  }
}

export function createWorkoutBuilderDraft(): WorkoutBuilderDraft {
  return {
    name: '',
    mode: 'workout',
    workouts: [{ id: 'workout-1', name: '', days: [], exercises: [] }],
  };
}

export function readWorkoutBuilderDraft(value: unknown): WorkoutBuilderDraft | null {
  return workoutBuilderDraftSchema.safeParse(value).data ?? null;
}

export function effectiveDraftName(draft: WorkoutBuilderDraft): string {
  return draft.name.trim() || draft.workouts[0]?.name.trim() || '';
}

/** Unfinished drafts may be saved locally, but are never sent as partial workouts. */
export function parseDraftForExport(
  draft: WorkoutBuilderDraft
): { draft: WorkoutBuilderDraft } | { issue: WorkoutBuilderIssue } {
  const clean = readWorkoutBuilderDraft(draft);
  if (!clean) {
    return { issue: { code: 'outOfRange' } };
  }

  if (!clean.name.trim() && (clean.mode !== 'workout' || !clean.workouts[0].name.trim())) {
    return { issue: { code: clean.mode === 'workout' ? 'workoutName' : 'planName' } };
  }

  for (const workout of clean.workouts) {
    const workoutName = workout.name.trim();
    if (clean.mode !== 'workout' && !workoutName) {
      return { issue: { code: 'eachWorkoutName' } };
    }

    if (workout.exercises.length === 0) {
      return {
        issue: workoutName ? { code: 'addExerciseTo', name: workoutName } : { code: 'addExercise' },
      };
    }

    if (clean.mode === 'weekly' && workout.days.length === 0) {
      return { issue: { code: 'chooseDay', name: workoutName } };
    }

    const incomplete = workout.exercises.some(
      (exercise) =>
        !exercise.name.trim() ||
        exercise.sets.length === 0 ||
        exercise.sets.some((set) => set.reps === 0)
    );
    if (incomplete) {
      return { issue: { code: 'incompleteExercise' } };
    }
  }

  return { draft: clean };
}

export function validateWorkoutBuilderDraft(
  draft: WorkoutBuilderDraft
): WorkoutBuilderIssue | null {
  const parsed = parseDraftForExport(draft);
  return 'issue' in parsed ? parsed.issue : null;
}
