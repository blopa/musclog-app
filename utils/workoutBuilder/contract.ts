import { LB_TO_KG, MAX_IMPORT_REPS, MAX_IMPORT_WEIGHT_KG } from '@/utils/workoutImport/parseNumber';

export interface WorkoutBuilderDraft {
  name: string;
  mode: 'workout' | 'weekly' | 'rotation';
  units: 'kg' | 'lb';
  workouts: WorkoutBuilderWorkout[];
}

export interface WorkoutBuilderWorkout {
  id: string;
  name: string;
  /** Musclog weekday indices: Monday = 0, Sunday = 6. */
  days: number[];
  exercises: WorkoutBuilderExercise[];
}

export interface WorkoutBuilderExercise {
  id: string;
  slug?: string;
  name: string;
  equipment?: string;
  muscle?: string;
  sets: WorkoutBuilderSet[];
  notes: string;
  group?: string;
}

export interface WorkoutBuilderSet {
  reps: number;
  weight?: number;
  restSeconds?: number;
}

export interface WorkoutBuilderCatalogueItem {
  slug: string;
  name: string;
  muscleGroups: string[];
  equipment: string;
}

export const WORKOUT_BUILDER_LIMITS = {
  workouts: 7,
  exercisesPerWorkout: 20,
  setsPerExercise: 10,
  nameLength: 100,
  notesLength: 1000,
  maxReps: MAX_IMPORT_REPS,
  maxWeightKg: MAX_IMPORT_WEIGHT_KG,
  maxWeightLb: Math.floor(MAX_IMPORT_WEIGHT_KG / LB_TO_KG),
  maxRestSeconds: 3600,
} as const;

export function createWorkoutBuilderDraft(): WorkoutBuilderDraft {
  return {
    name: '',
    mode: 'workout',
    units: 'kg',
    workouts: [{ id: 'workout-1', name: '', days: [], exercises: [] }],
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isText(value: unknown, length: number): value is string {
  return typeof value === 'string' && value.length <= length;
}

function isIdentifier(value: unknown): value is string {
  return isText(value, 160) && value.trim().length > 0;
}

function isNumberWithin(value: unknown, min: number, max: number, integer = true): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= min &&
    value <= max &&
    (!integer || Number.isInteger(value))
  );
}

function readSet(value: unknown, maxWeight: number): WorkoutBuilderSet | null {
  if (
    !isRecord(value) ||
    !isNumberWithin(value.reps, 0, WORKOUT_BUILDER_LIMITS.maxReps) ||
    (value.weight !== undefined && !isNumberWithin(value.weight, 0, maxWeight, false)) ||
    (value.restSeconds !== undefined &&
      !isNumberWithin(value.restSeconds, 0, WORKOUT_BUILDER_LIMITS.maxRestSeconds))
  ) {
    return null;
  }

  return {
    reps: value.reps,
    ...(value.weight === undefined ? {} : { weight: value.weight }),
    ...(value.restSeconds === undefined ? {} : { restSeconds: value.restSeconds }),
  };
}

function readExercise(value: unknown, maxWeight: number): WorkoutBuilderExercise | null {
  if (
    !isRecord(value) ||
    !isIdentifier(value.id) ||
    !isText(value.name, WORKOUT_BUILDER_LIMITS.nameLength) ||
    !isText(value.notes, WORKOUT_BUILDER_LIMITS.notesLength) ||
    (value.slug !== undefined && !isIdentifier(value.slug)) ||
    (value.equipment !== undefined && !isText(value.equipment, 80)) ||
    (value.muscle !== undefined && !isText(value.muscle, 80)) ||
    (value.group !== undefined && !isText(value.group, 160)) ||
    !Array.isArray(value.sets) ||
    value.sets.length > WORKOUT_BUILDER_LIMITS.setsPerExercise
  ) {
    return null;
  }

  const sets: WorkoutBuilderSet[] = [];
  for (const candidate of value.sets) {
    const set = readSet(candidate, maxWeight);
    if (!set) {
      return null;
    }

    sets.push(set);
  }

  return {
    id: value.id,
    name: value.name,
    notes: value.notes,
    sets,
    ...(value.slug === undefined ? {} : { slug: value.slug }),
    ...(value.equipment === undefined ? {} : { equipment: value.equipment }),
    ...(value.muscle === undefined ? {} : { muscle: value.muscle }),
    ...(value.group === undefined ? {} : { group: value.group }),
  };
}

function readWorkout(value: unknown, maxWeight: number): WorkoutBuilderWorkout | null {
  if (
    !isRecord(value) ||
    !isIdentifier(value.id) ||
    !isText(value.name, WORKOUT_BUILDER_LIMITS.nameLength) ||
    !Array.isArray(value.days) ||
    value.days.length > 7 ||
    !value.days.every((day: unknown) => isNumberWithin(day, 0, 6)) ||
    !Array.isArray(value.exercises) ||
    value.exercises.length > WORKOUT_BUILDER_LIMITS.exercisesPerWorkout
  ) {
    return null;
  }

  const exercises: WorkoutBuilderExercise[] = [];
  const exerciseIds = new Set<string>();
  for (const candidate of value.exercises) {
    const exercise = readExercise(candidate, maxWeight);
    if (!exercise || exerciseIds.has(exercise.id)) {
      return null;
    }

    exerciseIds.add(exercise.id);
    exercises.push(exercise);
  }

  return { id: value.id, name: value.name, days: [...new Set<number>(value.days)], exercises };
}

/** Rebuild browser storage from an allowlist before rendering or exporting it. */
export function readWorkoutBuilderDraft(value: unknown): WorkoutBuilderDraft | null {
  if (
    !isRecord(value) ||
    !isText(value.name, WORKOUT_BUILDER_LIMITS.nameLength) ||
    (value.mode !== 'workout' && value.mode !== 'weekly' && value.mode !== 'rotation') ||
    (value.units !== 'kg' && value.units !== 'lb') ||
    !Array.isArray(value.workouts) ||
    value.workouts.length < 1 ||
    value.workouts.length > WORKOUT_BUILDER_LIMITS.workouts ||
    (value.mode === 'workout' && value.workouts.length !== 1)
  ) {
    return null;
  }

  const maxWeight =
    value.units === 'kg' ? WORKOUT_BUILDER_LIMITS.maxWeightKg : WORKOUT_BUILDER_LIMITS.maxWeightLb;
  const workouts: WorkoutBuilderWorkout[] = [];
  const workoutIds = new Set<string>();
  for (const candidate of value.workouts) {
    const workout = readWorkout(candidate, maxWeight);
    if (!workout || workoutIds.has(workout.id)) {
      return null;
    }

    workoutIds.add(workout.id);
    workouts.push(workout);
  }

  return { name: value.name, mode: value.mode, units: value.units, workouts };
}

/** Unfinished drafts may be saved locally, but are never sent as partial workouts. */
export function validateWorkoutBuilderDraft(draft: WorkoutBuilderDraft): string | null {
  const clean = readWorkoutBuilderDraft(draft);
  if (!clean) {
    return 'Check the number of workouts, exercises and sets, and make sure all values are in range.';
  }

  if (!clean.name.trim() && (clean.mode !== 'workout' || !clean.workouts[0].name.trim())) {
    return clean.mode === 'workout' ? 'Give your workout a name.' : 'Give your plan a name.';
  }

  for (const workout of clean.workouts) {
    const name = workout.name.trim();
    if (clean.mode !== 'workout' && !name) {
      return 'Give each workout a name.';
    }

    if (workout.exercises.length === 0) {
      return name ? `Add an exercise to ${name}.` : 'Add at least one exercise.';
    }

    if (clean.mode === 'weekly' && workout.days.length === 0) {
      return `Choose at least one day for ${name}.`;
    }

    for (const exercise of workout.exercises) {
      if (
        !exercise.name.trim() ||
        exercise.sets.length === 0 ||
        exercise.sets.some((set) => set.reps === 0)
      ) {
        return 'Each exercise needs a name and at least one set with a positive rep target.';
      }
    }
  }

  return null;
}
