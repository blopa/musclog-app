import { Dumbbell } from 'lucide-react-native';

import type Exercise from '@/database/models/Exercise';
import type {
  ExerciseInWorkout,
  PlanTemplateInput,
} from '@/database/services/WorkoutTemplateService';
import { extractExerciseMetadata } from '@/utils/workout';

import {
  newReviewExercise,
  patchReviewExercise,
  type ReviewAddTarget,
  type ReviewExercise,
  type ReviewPatch,
  type ReviewPosition,
  type ReviewWorkout,
} from './model';

function toReviewExercise(exercise: ExerciseInWorkout): ReviewExercise {
  const { sets, isBodyweight, groupId, notes, progression } = extractExerciseMetadata(exercise);

  return {
    exerciseId: exercise.id,
    name: exercise.label,
    isBodyweight,
    sets,
    groupId,
    notes,
    progression,
  };
}

function applyReviewExercise(
  exercise: ExerciseInWorkout,
  review: ReviewExercise
): ExerciseInWorkout {
  const first = review.sets[0];

  return {
    ...exercise,
    id: review.exerciseId,
    label: review.name,
    isBodyweight: review.isBodyweight,
    notes: review.notes,
    progression: review.progression,
    sets: review.sets.length,
    reps: first?.reps ?? 0,
    weight: first?.weight ?? 0,
    restTimeAfter: first?.restTimeAfter,
    setType: first?.setType,
    setDetails: review.sets,
  };
}

export function reviewWorkoutsFromTemplates(templates: PlanTemplateInput[]): ReviewWorkout[] {
  return templates.map(({ template }) => ({
    name: template.name,
    exercises: template.exercises.map(toReviewExercise),
  }));
}

export function addPlanExercise(
  templates: PlanTemplateInput[],
  target: ReviewAddTarget,
  exercise: Exercise
): PlanTemplateInput[] {
  const review = newReviewExercise(exercise);
  const item: ExerciseInWorkout = {
    id: exercise.id,
    label: review.name,
    description: '',
    icon: Dumbbell,
    iconBgColor: '',
    iconColor: '',
    sets: review.sets.length,
    reps: review.sets[0]?.reps ?? 0,
    weight: review.sets[0]?.weight ?? 0,
    isBodyweight: review.isBodyweight,
    restTimeAfter: review.sets[0]?.restTimeAfter,
    setType: review.sets[0]?.setType,
    setDetails: review.sets,
  };

  if ('name' in target) {
    return [
      ...templates,
      {
        template: { name: target.name, exercises: [item], selectedDays: [] },
        position: templates.length,
      },
    ];
  }

  return templates.map((input, index) =>
    index === target.workout
      ? {
          ...input,
          template: { ...input.template, exercises: [...input.template.exercises, item] },
        }
      : input
  );
}

export function editPlanTemplates(
  templates: PlanTemplateInput[],
  position: ReviewPosition,
  patch: ReviewPatch | null
): PlanTemplateInput[] {
  const edited = templates.map((input, workoutIndex) => {
    if (workoutIndex !== position.workout) {
      return input;
    }

    const exercises = input.template.exercises.flatMap((exercise, exerciseIndex) => {
      if (exerciseIndex !== position.exercise) {
        return [exercise];
      }

      return patch
        ? [applyReviewExercise(exercise, patchReviewExercise(toReviewExercise(exercise), patch))]
        : [];
    });

    return { ...input, template: { ...input.template, exercises } };
  });

  return edited
    .filter((input) => input.template.exercises.length > 0)
    .map((input, index) => (input.position === undefined ? input : { ...input, position: index }));
}
