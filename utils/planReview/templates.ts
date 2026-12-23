import type {
  PlannedExercise,
  PlanTemplateInput,
} from '@/database/services/WorkoutTemplateService';

import type { ReviewEdit, ReviewExercise, ReviewWorkout } from './model';

function toReviewExercise(exercise: PlannedExercise, id: string): ReviewExercise {
  const { id: exerciseId, label, sets, isBodyweight, groupId, notes, progression } = exercise;

  return { id, exerciseId, name: label, isBodyweight, sets, groupId, notes, progression };
}

function toPlannedExercise(
  { exerciseId, name, sets, isBodyweight, groupId, notes, progression }: ReviewExercise,
  source?: PlannedExercise
): PlannedExercise {
  return {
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
  const before = reviewWorkoutsFromTemplates(templates);
  const after = edit(before);
  if (after === before) {
    return templates;
  }

  const inputs = new Map(before.map((workout, index) => [workout.id, templates[index]]));
  const sources = new Map(
    before.flatMap((workout, workoutIndex) =>
      workout.exercises.map((review, index) => [
        review.id,
        { review, exercise: templates[workoutIndex].template.exercises[index] },
      ])
    )
  );

  return after
    .filter((workout) => workout.exercises.length > 0)
    .map((workout, position) => {
      const input = inputs.get(workout.id) ?? {
        template: { name: workout.name, exercises: [], selectedDays: [] },
        position,
      };
      const exercises = workout.exercises.map((review) => {
        const source = sources.get(review.id);

        return source?.review === review
          ? source.exercise
          : toPlannedExercise(review, source?.exercise);
      });

      return {
        ...input,
        template: { ...input.template, exercises },
        ...(input.position === undefined ? {} : { position }),
      };
    });
}
