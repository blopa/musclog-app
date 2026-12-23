import { appExerciseId } from '@/utils/exerciseImage';

import type { PlanExercise, WorkoutPlanDraft } from './contract';

export type CatalogueNames = { exerciseSlug: string; names: readonly string[] };

export type OwnExercise = { id: string; name: string };

export type ResolvedExercise = Omit<PlanExercise, 'exerciseSlug'> & { exerciseId: string };

export type ResolvedWorkout = { name?: string; exercises: ResolvedExercise[] };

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

export const readableExerciseName = (requested: string) => requested.replace(/_+/g, ' ').trim();

const addToIndex = (index: Map<string, Set<string>>, key: string, id: string) => {
  if (key) {
    index.set(key, (index.get(key) ?? new Set<string>()).add(id));
  }
};

const onlyMatch = (ids: Set<string> | undefined) => (ids?.size === 1 ? [...ids][0] : undefined);

const ownNameKey = (name: string) => name.trim().toLowerCase();

export function resolvePlanExercises(
  plan: WorkoutPlanDraft,
  catalogue: readonly CatalogueNames[],
  ownExercises: readonly OwnExercise[] = [],
  chosen: ReadonlyMap<string, string> = new Map()
): ResolvedPlan {
  const slugs = new Set<string>();
  const byKey = new Map<string, Set<string>>();
  for (const { exerciseSlug, names } of catalogue) {
    slugs.add(exerciseSlug);
    for (const name of [exerciseSlug, ...names]) {
      addToIndex(byKey, normalizeExerciseKey(name), exerciseSlug);
    }
  }

  const ownByName = new Map<string, Set<string>>();
  const ownByKey = new Map<string, Set<string>>();
  for (const { id, name } of ownExercises) {
    addToIndex(ownByName, ownNameKey(name), id);
    addToIndex(ownByKey, normalizeExerciseKey(name), id);
  }

  const findExerciseId = (requested: string): string | undefined => {
    const picked = chosen.get(requested);
    if (picked) {
      return picked;
    }

    if (slugs.has(requested)) {
      return appExerciseId(requested);
    }

    const key = normalizeExerciseKey(requested);
    const namedByThePerson = onlyMatch(ownByName.get(ownNameKey(requested)));
    if (namedByThePerson) {
      return namedByThePerson;
    }

    const slug = onlyMatch(byKey.get(key));
    return slug ? appExerciseId(slug) : onlyMatch(ownByKey.get(key));
  };

  const unmatched: UnmatchedExercise[] = [];
  const workouts: ResolvedWorkout[] = [];
  plan.workouts.forEach((workout, workoutIndex) => {
    const exercises: ResolvedExercise[] = [];
    for (const { exerciseSlug: requested, ...exercise } of workout.exercises) {
      const exerciseId = findExerciseId(requested);
      if (!exerciseId) {
        unmatched.push({ requested, workoutIndex });
      } else if (!exercises.some((chosen) => chosen.exerciseId === exerciseId)) {
        exercises.push({ ...exercise, exerciseId });
      }
    }

    if (exercises.length > 0) {
      workouts.push({ name: workout.name, exercises });
    }
  });

  return { plan, workouts, unmatched };
}
