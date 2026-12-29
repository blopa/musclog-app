import { randomUUID } from 'expo-crypto';

import type Exercise from '@/database/models/Exercise';
import { joinRepRangeNote, splitRepRangeNote } from '@/utils/aiWorkoutPlan/repRangeNote';
import type { ProgressionRule } from '@/utils/progressionRuleSchema';
import { trainingRules } from '@/utils/rules/training';
import {
  applyExerciseSwap,
  isBodyweightExercise,
  repeatSet,
  type TemplateSetDetail,
} from '@/utils/workout';

export interface ReviewExercise {
  id: string;
  exerciseId: string;
  name: string;
  isBodyweight: boolean;
  sets: TemplateSetDetail[];
  suggestedWeightKg?: number;
  groupId?: string;
  notes?: string;
  progression?: ProgressionRule | null;
}

export interface ReviewWorkout {
  id: string;
  name: string;
  exercises: ReviewExercise[];
}

export type ReviewPatch = Partial<Pick<ReviewExercise, 'name' | 'sets' | 'progression'>>;

export interface ReviewPosition {
  workout: number;
  exercise: number;
}

export type ReviewAddTarget = { workout: number } | { name: string };

export type PickedExercise = Pick<Exercise, 'id' | 'name' | 'equipmentType'>;

export type ReviewEdit =
  | { type: 'patch'; position: ReviewPosition; patch: ReviewPatch }
  | { type: 'swap'; position: ReviewPosition; exercise: PickedExercise }
  | { type: 'add'; target: ReviewAddTarget; exercise: PickedExercise }
  | { type: 'remove'; position: ReviewPosition };

export function defaultTemplateSets(): TemplateSetDetail[] {
  const { sets, reps, restSeconds } = trainingRules.templateSetDefaults;

  return repeatSet(sets, { reps, weight: 0, restTimeAfter: restSeconds, setType: 'normal' });
}

export function newReviewExercise(exercise: PickedExercise): ReviewExercise {
  return {
    id: randomUUID(),
    exerciseId: exercise.id,
    name: exercise.name ?? '',
    isBodyweight: isBodyweightExercise(exercise.equipmentType),
    sets: defaultTemplateSets(),
  };
}

const maxReps = (sets: TemplateSetDetail[]) => Math.max(0, ...sets.map((set) => set.reps));

export function repRangeOf({ sets, notes }: Pick<ReviewExercise, 'sets' | 'notes'>) {
  return splitRepRangeNote(maxReps(sets), notes);
}

export function patchReviewExercise(current: ReviewExercise, patch: ReviewPatch): ReviewExercise {
  const next = { ...current, ...patch };
  if (!patch.sets) {
    return next;
  }

  const { minReps, note } = repRangeOf(current);
  const reps = maxReps(patch.sets);

  return {
    ...next,
    notes: joinRepRangeNote(
      reps,
      minReps !== undefined && minReps < reps ? minReps : undefined,
      note
    ),
  };
}

export function swapReviewExerciseState(
  current: ReviewExercise,
  replacement: PickedExercise
): ReviewExercise {
  return {
    ...applyExerciseSwap(current, replacement.equipmentType),
    exerciseId: replacement.id,
    name: replacement.name ?? '',
  };
}

export function editReviewExercise(position: ReviewPosition, patch: ReviewPatch): ReviewEdit {
  return { type: 'patch', position, patch };
}

export function swapReviewExercise(position: ReviewPosition, exercise: PickedExercise): ReviewEdit {
  return { type: 'swap', position, exercise };
}

export function removeReviewExercise(position: ReviewPosition): ReviewEdit {
  return { type: 'remove', position };
}

export function addReviewExercise(target: ReviewAddTarget, exercise: PickedExercise): ReviewEdit {
  return { type: 'add', target, exercise };
}

function replaceExercises(
  workouts: ReviewWorkout[],
  workoutIndex: number,
  exercises: ReviewExercise[]
): ReviewWorkout[] {
  return workouts.map((workout, index) =>
    index === workoutIndex ? { ...workout, exercises } : workout
  );
}

/** Applies a structured review edit intent to a review workout list without mutating inputs. */
export function applyReviewEdit(workouts: ReviewWorkout[], edit: ReviewEdit): ReviewWorkout[] {
  switch (edit.type) {
    case 'patch':
    case 'swap': {
      const target = workouts[edit.position.workout]?.exercises[edit.position.exercise];
      if (!target) {
        return workouts;
      }

      const updated =
        edit.type === 'patch'
          ? patchReviewExercise(target, edit.patch)
          : swapReviewExerciseState(target, edit.exercise);

      return replaceExercises(
        workouts,
        edit.position.workout,
        workouts[edit.position.workout].exercises.map((exercise, index) =>
          index === edit.position.exercise ? updated : exercise
        )
      );
    }

    case 'remove': {
      const workout = workouts[edit.position.workout];
      if (!workout?.exercises[edit.position.exercise]) {
        return workouts;
      }

      return replaceExercises(
        workouts,
        edit.position.workout,
        workout.exercises.filter((_, index) => index !== edit.position.exercise)
      );
    }

    case 'add': {
      if ('workout' in edit.target) {
        const workout = workouts[edit.target.workout];
        if (!workout) {
          return workouts;
        }

        return replaceExercises(workouts, edit.target.workout, [
          ...workout.exercises,
          newReviewExercise(edit.exercise),
        ]);
      }

      const name = edit.target.name.trim();

      return name
        ? [...workouts, { id: randomUUID(), name, exercises: [newReviewExercise(edit.exercise)] }]
        : workouts;
    }
  }
}

export const countReviewExercises = (workouts: ReviewWorkout[]) =>
  workouts.reduce((total, workout) => total + workout.exercises.length, 0);
