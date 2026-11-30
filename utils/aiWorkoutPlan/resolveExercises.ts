import type { PlanExercise, WorkoutPlanDraft } from './contract';

export type CatalogueNames = { exerciseSlug: string; names: readonly string[] };

export type ResolvedWorkout = { name?: string; exercises: PlanExercise[] };

export type UnmatchedExercise = {
  requested: string;
  workoutIndex: number;
};

export type ResolvedPlan = {
  plan: WorkoutPlanDraft;
  workouts: ResolvedWorkout[];
  unmatched: UnmatchedExercise[];
};

export function normalizeExerciseKey(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9Ѐ-ӿ]+/g, ' ')
    .trim();
}

export function resolvePlanExercises(
  plan: WorkoutPlanDraft,
  catalogue: readonly CatalogueNames[]
): ResolvedPlan {
  const bySlug = new Map<string, string>();
  const byKey = new Map<string, Set<string>>();
  for (const { exerciseSlug, names } of catalogue) {
    bySlug.set(exerciseSlug, exerciseSlug);
    for (const key of [exerciseSlug, ...names].map(normalizeExerciseKey)) {
      if (key) {
        const slugs = byKey.get(key) ?? new Set<string>();
        slugs.add(exerciseSlug);
        byKey.set(key, slugs);
      }
    }
  }

  const find = (requested: string): string | undefined => {
    const exact = bySlug.get(requested);
    if (exact) {
      return exact;
    }

    const slugs = byKey.get(normalizeExerciseKey(requested));
    return slugs?.size === 1 ? [...slugs][0] : undefined;
  };

  const unmatched: UnmatchedExercise[] = [];
  const workouts: ResolvedWorkout[] = [];
  plan.workouts.forEach((workout, workoutIndex) => {
    const exercises: PlanExercise[] = [];
    for (const exercise of workout.exercises) {
      const slug = find(exercise.exerciseSlug);
      if (!slug) {
        unmatched.push({ requested: exercise.exerciseSlug, workoutIndex });
      } else if (!exercises.some((chosen) => chosen.exerciseSlug === slug)) {
        exercises.push({ ...exercise, exerciseSlug: slug });
      }
    }

    if (exercises.length > 0) {
      workouts.push({ name: workout.name, exercises });
    }
  });

  return { plan, workouts, unmatched };
}
