import { joinRepRangeNote, splitRepRangeNote } from '@/utils/aiWorkoutPlan/repRangeNote';
import type { ProgressionRule } from '@/utils/progressionRuleSchema';
import type { TemplateSetDetail } from '@/utils/workout';

export interface ReviewExercise {
  exerciseId: string;
  name: string;
  isBodyweight: boolean;
  sets: TemplateSetDetail[];
  groupId?: string;
  notes?: string;
  progression?: ProgressionRule | null;
}

export interface ReviewWorkout {
  name: string;
  exercises: ReviewExercise[];
}

export type ReviewPatch = Partial<
  Pick<ReviewExercise, 'exerciseId' | 'name' | 'isBodyweight' | 'sets' | 'progression'>
>;

export interface ReviewPosition {
  workout: number;
  exercise: number;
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

export function swapPatch(
  current: ReviewExercise,
  replacement: Pick<ReviewExercise, 'exerciseId' | 'name' | 'isBodyweight'>
): ReviewPatch {
  return {
    ...replacement,
    sets: current.sets.map((set) => ({ ...set, weight: 0 })),
    progression: null,
  };
}

export const countReviewExercises = (workouts: ReviewWorkout[]) =>
  workouts.reduce((total, workout) => total + workout.exercises.length, 0);
