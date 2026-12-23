import { randomUUID } from 'expo-crypto';

import type Exercise from '@/database/models/Exercise';
import { joinRepRangeNote, splitRepRangeNote } from '@/utils/aiWorkoutPlan/repRangeNote';
import type { ProgressionRule } from '@/utils/progressionRuleSchema';
import { trainingRules } from '@/utils/rules/training';
import { isBodyweightExercise, repeatSet, type TemplateSetDetail } from '@/utils/workout';

export interface ReviewExercise {
  id: string;
  exerciseId: string;
  name: string;
  isBodyweight: boolean;
  sets: TemplateSetDetail[];
  groupId?: string;
  notes?: string;
  progression?: ProgressionRule | null;
  localPick?: { equipmentType?: string };
}

export interface ReviewWorkout {
  id: string;
  name: string;
  exercises: ReviewExercise[];
}

export type ReviewPatch = Partial<
  Pick<
    ReviewExercise,
    'exerciseId' | 'name' | 'isBodyweight' | 'sets' | 'progression' | 'localPick'
  >
>;

export interface ReviewPosition {
  workout: number;
  exercise: number;
}

export type ReviewAddTarget = { workout: number } | { name: string };

export type ReviewEdit = (workouts: ReviewWorkout[]) => ReviewWorkout[];

type PickedExercise = Pick<Exercise, 'id' | 'name' | 'equipmentType'>;

function pickedFields({ id, name, equipmentType }: PickedExercise) {
  return {
    exerciseId: id,
    name: name ?? '',
    isBodyweight: isBodyweightExercise(equipmentType),
    localPick: { equipmentType },
  };
}

export function newReviewExercise(exercise: PickedExercise): ReviewExercise {
  const { sets, reps, restSeconds } = trainingRules.templateSetDefaults;

  return {
    id: randomUUID(),
    ...pickedFields(exercise),
    sets: repeatSet(sets, { reps, weight: 0, restTimeAfter: restSeconds, setType: 'normal' }),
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

export function swapPatch(current: ReviewExercise, replacement: PickedExercise): ReviewPatch {
  return {
    ...pickedFields(replacement),
    sets: current.sets.map((set) => ({ ...set, weight: 0 })),
    progression: null,
  };
}

function changeExercises(
  index: number,
  change: (exercises: ReviewExercise[]) => ReviewExercise[] | null
): ReviewEdit {
  return (workouts) => {
    const workout = workouts[index];
    const exercises = workout && change(workout.exercises);

    return exercises
      ? workouts.map((other) => (other === workout ? { ...workout, exercises } : other))
      : workouts;
  };
}

export function editReviewExercise(position: ReviewPosition, patch: ReviewPatch): ReviewEdit {
  return changeExercises(position.workout, (exercises) =>
    exercises[position.exercise]
      ? exercises.map((exercise, index) =>
          index === position.exercise ? patchReviewExercise(exercise, patch) : exercise
        )
      : null
  );
}

export function removeReviewExercise(position: ReviewPosition): ReviewEdit {
  return changeExercises(position.workout, (exercises) =>
    exercises[position.exercise]
      ? exercises.filter((_, index) => index !== position.exercise)
      : null
  );
}

export function addReviewExercise(target: ReviewAddTarget, exercise: PickedExercise): ReviewEdit {
  if ('workout' in target) {
    return changeExercises(target.workout, (exercises) => [
      ...exercises,
      newReviewExercise(exercise),
    ]);
  }

  const name = target.name.trim();

  return (workouts) =>
    name
      ? [...workouts, { id: randomUUID(), name, exercises: [newReviewExercise(exercise)] }]
      : workouts;
}

export const countReviewExercises = (workouts: ReviewWorkout[]) =>
  workouts.reduce((total, workout) => total + workout.exercises.length, 0);
