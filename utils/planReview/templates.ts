import type {
  PlannedExercise,
  PlanTemplateInput,
} from '@/database/services/WorkoutTemplateService';
import { applyExerciseSwap, isBodyweightExercise } from '@/utils/workout';

import {
  defaultTemplateSets,
  patchReviewExercise,
  type PickedExercise,
  type ReviewEdit,
  type ReviewExercise,
  type ReviewWorkout,
} from './model';

function toReviewExercise(exercise: PlannedExercise, id: string): ReviewExercise {
  const { id: exerciseId, label: name, ...details } = exercise;
  const { sets, isBodyweight, suggestedWeightKg, groupId, notes, progression } = details;

  return {
    id,
    exerciseId,
    name,
    isBodyweight,
    sets,
    suggestedWeightKg,
    groupId,
    notes,
    progression,
  };
}

function toPlannedExercise(review: ReviewExercise, source?: PlannedExercise): PlannedExercise {
  const { exerciseId, name, sets, isBodyweight, groupId, notes, progression } = review;

  return {
    suggestedWeightKg: review.suggestedWeightKg,
    templateExerciseId: source?.templateExerciseId,
    id: exerciseId,
    label: name,
    sets,
    isBodyweight,
    groupId,
    notes,
    progression,
  };
}

function newPlannedExercise(exercise: PickedExercise): PlannedExercise {
  return {
    id: exercise.id,
    label: exercise.name ?? '',
    isBodyweight: isBodyweightExercise(exercise.equipmentType),
    sets: defaultTemplateSets(),
  };
}

function replaceTemplateExercise(
  templates: PlanTemplateInput[],
  workoutIndex: number,
  exerciseIndex: number,
  nextExercise: PlannedExercise
): PlanTemplateInput[] {
  return templates.map((input, wIndex) =>
    wIndex === workoutIndex
      ? {
          ...input,
          template: {
            ...input.template,
            exercises: input.template.exercises.map((exercise, eIndex) =>
              eIndex === exerciseIndex ? nextExercise : exercise
            ),
          },
        }
      : input
  );
}

export function reviewWorkoutsFromTemplates(templates: PlanTemplateInput[]): ReviewWorkout[] {
  return templates.map(({ template }, workoutIndex) => ({
    id: String(workoutIndex),
    name: template.name,
    exercises: template.exercises.map((exercise, index) =>
      toReviewExercise(exercise, `${workoutIndex}-${index}`)
    ),
  }));
}

export function editPlanTemplates(
  templates: PlanTemplateInput[],
  edit: ReviewEdit
): PlanTemplateInput[] {
  switch (edit.type) {
    case 'patch': {
      const target = templates[edit.position.workout]?.template.exercises[edit.position.exercise];
      if (!target) {
        return templates;
      }

      const patched = patchReviewExercise(
        toReviewExercise(target, `${edit.position.workout}-${edit.position.exercise}`),
        edit.patch
      );

      return replaceTemplateExercise(
        templates,
        edit.position.workout,
        edit.position.exercise,
        toPlannedExercise(patched, target)
      );
    }

    case 'swap': {
      const target = templates[edit.position.workout]?.template.exercises[edit.position.exercise];
      if (!target) {
        return templates;
      }

      const swapped: PlannedExercise = {
        ...applyExerciseSwap(target, edit.exercise.equipmentType),
        id: edit.exercise.id,
        label: edit.exercise.name ?? '',
        suggestedWeightKg: undefined,
      };

      return replaceTemplateExercise(
        templates,
        edit.position.workout,
        edit.position.exercise,
        swapped
      );
    }

    case 'remove': {
      const workout = templates[edit.position.workout];
      if (!workout?.template.exercises[edit.position.exercise]) {
        return templates;
      }

      const remainingExercises = workout.template.exercises.filter(
        (_, index) => index !== edit.position.exercise
      );

      return templates
        .flatMap((input, index) => {
          if (index !== edit.position.workout) {
            return [input];
          }

          return remainingExercises.length > 0
            ? [{ ...input, template: { ...input.template, exercises: remainingExercises } }]
            : [];
        })
        .map((input, position) => ({
          ...input,
          ...(input.position === undefined ? {} : { position }),
        }));
    }

    case 'add': {
      if ('workout' in edit.target) {
        const workoutIndex = edit.target.workout;
        const workout = templates[workoutIndex];
        if (!workout) {
          return templates;
        }

        return templates.map((input, index) =>
          index === workoutIndex
            ? {
                ...input,
                template: {
                  ...input.template,
                  exercises: [...input.template.exercises, newPlannedExercise(edit.exercise)],
                },
              }
            : input
        );
      }

      const name = edit.target.name.trim();
      if (!name) {
        return templates;
      }

      return [
        ...templates,
        {
          template: { name, exercises: [newPlannedExercise(edit.exercise)], selectedDays: [] },
          position: templates.length,
        },
      ];
    }
  }
}
