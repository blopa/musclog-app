import type { Units } from '@/constants/settings';
import { displayToKg, kgToDisplay } from '@/utils/unitConversion';
import type { WorkoutBuilderCatalogueItem } from '@/utils/workoutBuilder/catalogue';
import {
  createWorkoutBuilderDraft,
  WORKOUT_BUILDER_LIMITS as LIMITS,
  type WorkoutBuilderDraft,
  type WorkoutBuilderExercise,
  type WorkoutBuilderSet,
  type WorkoutBuilderWorkout,
} from '@/utils/workoutBuilder/contract';

export const DEFAULT_SET: WorkoutBuilderSet = { reps: 10, restSeconds: 60 };
const DEFAULT_SET_COUNT = 3;
const STARTER_SET: WorkoutBuilderSet = { reps: 8, restSeconds: 90 };
export const SEARCH_RESULT_LIMIT = 25;

export type WorkoutName = (position: number) => string;

export const humanize = (value: string) => value.replace(/[_-]+/g, ' ');

export const maxDisplayWeight = (units: Units) =>
  Math.floor(kgToDisplay(LIMITS.maxWeightKg, units));

export const displayWeight = (weightKg: number | undefined, units: Units) =>
  weightKg === undefined ? undefined : Math.round(kgToDisplay(weightKg, units) * 100) / 100;

export const weightKgFromDisplay = (value: number | undefined, units: Units) =>
  value === undefined ? undefined : displayToKg(value, units);

export function weekdayName(day: number, language: string, style: 'long' | 'short'): string {
  return new Intl.DateTimeFormat(language, { weekday: style, timeZone: 'UTC' }).format(
    Date.UTC(2024, 0, 1 + day)
  );
}

export const toggleDay = (days: readonly number[], day: number) =>
  days.includes(day)
    ? days.filter((current) => current !== day)
    : [...days, day].sort((a, b) => a - b);

export function moveItem<T extends { id: string }>(
  items: readonly T[],
  id: string,
  offset: -1 | 1
): T[] {
  const index = items.findIndex((item) => item.id === id);
  const next = index + offset;
  const reordered = [...items];
  if (index >= 0 && next >= 0 && next < items.length) {
    [reordered[next], reordered[index]] = [reordered[index], reordered[next]];
  }

  return reordered;
}

export function cloneExercise(
  exercise: WorkoutBuilderExercise,
  id: string
): WorkoutBuilderExercise {
  return {
    ...exercise,
    id,
    sets: exercise.sets.map((set) => ({ ...set })),
  };
}

export function duplicateItem<T extends { id: string }>(
  items: readonly T[],
  id: string,
  newId: string
): T[] {
  return items.flatMap((item) => {
    if (item.id !== id) {
      return [item];
    }

    const copy: T = { ...item, id: newId };
    if ('sets' in item && Array.isArray(item.sets)) {
      (copy as T & { sets: unknown[] }).sets = item.sets.map((set) =>
        set && typeof set === 'object' ? { ...set } : set
      );
    }

    return [item, copy];
  });
}

export const withoutItem = <T extends { id: string }>(items: readonly T[], id: string): T[] =>
  items.filter((item) => item.id !== id);

export function updateWorkout(
  draft: WorkoutBuilderDraft,
  workoutId: string,
  patch: Partial<WorkoutBuilderWorkout>
): WorkoutBuilderDraft {
  return {
    ...draft,
    workouts: draft.workouts.map((workout) =>
      workout.id === workoutId ? { ...workout, ...patch } : workout
    ),
  };
}

export function setMode(
  draft: WorkoutBuilderDraft,
  mode: WorkoutBuilderDraft['mode'],
  workoutName: WorkoutName
): WorkoutBuilderDraft {
  const becomesPlan = draft.mode === 'workout' && mode !== 'workout';

  return {
    ...draft,
    mode,
    workouts: becomesPlan
      ? draft.workouts.map((workout, index) => ({
          ...workout,
          name: workout.name.trim() || draft.name.trim() || workoutName(index + 1),
        }))
      : draft.workouts,
  };
}

export function addWorkout(
  draft: WorkoutBuilderDraft,
  workout: WorkoutBuilderWorkout,
  workoutName: WorkoutName
): WorkoutBuilderDraft {
  const plan = draft.mode === 'workout' ? setMode(draft, 'weekly', workoutName) : draft;

  return { ...plan, workouts: [...plan.workouts, workout] };
}

export function newExercise(
  id: string,
  source: Pick<WorkoutBuilderExercise, 'name' | 'slug' | 'equipment' | 'muscle'>
): WorkoutBuilderExercise {
  return {
    ...source,
    name: source.name.slice(0, LIMITS.nameLength),
    id,
    notes: '',
    sets: Array.from({ length: DEFAULT_SET_COUNT }, () => ({ ...DEFAULT_SET })),
  };
}

export const catalogueSource = (item: WorkoutBuilderCatalogueItem) => ({
  slug: item.slug,
  name: item.name,
  equipment: item.equipment,
  muscle: item.muscleGroup,
});

export function filterExercises(
  exercises: readonly WorkoutBuilderCatalogueItem[],
  { query, muscle, equipment }: { query: string; muscle: string; equipment: string }
): WorkoutBuilderCatalogueItem[] {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);

  return exercises.filter((item) => {
    if ((muscle && item.muscleGroup !== muscle) || (equipment && item.equipment !== equipment)) {
      return false;
    }

    return words.every((word) => item.searchText.includes(word));
  });
}

export const countExercises = (draft: WorkoutBuilderDraft) =>
  draft.workouts.reduce((sum, workout) => sum + workout.exercises.length, 0);

export const downloadName = (draftName: string, extension: 'gif' | 'json' = 'json') =>
  `${
    draftName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'workout'
  }.musclog.${extension}`;

export const STARTERS = [
  {
    titleKey: 'websiteToolWorkoutBuilder.starters.fullBody',
    workouts: [
      {
        titleKey: 'websiteToolWorkoutBuilder.starters.fullBody',
        slugs: ['Goblet_Squat', 'Dumbbell_Bench_Press', 'One-Arm_Dumbbell_Row'],
      },
    ],
  },
  {
    titleKey: 'websiteToolWorkoutBuilder.starters.upperLower',
    workouts: [
      {
        titleKey: 'websiteToolWorkoutBuilder.starters.upper',
        slugs: ['Dumbbell_Bench_Press', 'One-Arm_Dumbbell_Row', 'Dumbbell_Shoulder_Press'],
      },
      {
        titleKey: 'websiteToolWorkoutBuilder.starters.lower',
        slugs: ['Leg_Press', 'Romanian_Deadlift', 'Standing_Calf_Raises'],
      },
    ],
  },
  {
    titleKey: 'websiteToolWorkoutBuilder.starters.pushPullLegs',
    workouts: [
      {
        titleKey: 'websiteToolWorkoutBuilder.starters.push',
        slugs: ['Dumbbell_Bench_Press', 'Dumbbell_Shoulder_Press'],
      },
      {
        titleKey: 'websiteToolWorkoutBuilder.starters.pull',
        slugs: ['Wide-Grip_Lat_Pulldown', 'One-Arm_Dumbbell_Row'],
      },
      {
        titleKey: 'websiteToolWorkoutBuilder.starters.legs',
        slugs: ['Goblet_Squat', 'Romanian_Deadlift', 'Standing_Calf_Raises'],
      },
    ],
  },
] as const;

export function starterDraft(
  starter: (typeof STARTERS)[number],
  catalogue: readonly WorkoutBuilderCatalogueItem[],
  title: (key: string) => string
): WorkoutBuilderDraft {
  const bySlug = new Map(catalogue.map((item) => [item.slug, item]));
  const single = starter.workouts.length === 1;

  return {
    ...createWorkoutBuilderDraft(),
    name: title(starter.titleKey),
    mode: single ? 'workout' : 'weekly',
    workouts: starter.workouts.map((workout, position) => ({
      id: `starter-workout-${position}`,
      name: title(workout.titleKey),
      days: single ? [] : [position * 2],
      exercises: workout.slugs.flatMap((slug, index) => {
        const item = bySlug.get(slug);

        return item
          ? [
              {
                ...newExercise(`starter-exercise-${position}-${index}`, catalogueSource(item)),
                sets: Array.from({ length: DEFAULT_SET_COUNT }, () => ({ ...STARTER_SET })),
              },
            ]
          : [];
      }),
    })),
  };
}
