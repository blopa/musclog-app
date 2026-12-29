import type { RawWorkoutTemplate, RawWorkoutTemplateExercise } from '@/data/workoutTemplates';

import type { WorkoutPlanDraft } from './contract';
import type { ResolvedWorkout } from './resolveExercises';

export type PlanCreateOptions = {
  cycleType?: 'weekly';
  weekDays?: number[];
  markSuggestedWeights: boolean;
};

function marksSuggestedWeights(plan: WorkoutPlanDraft): boolean {
  return (
    plan.source !== 'musclog' ||
    plan.workouts.some((workout) =>
      workout.exercises.some((exercise) => exercise.weightKg !== undefined)
    )
  );
}

export function planToRawTemplate(
  plan: WorkoutPlanDraft,
  workouts: readonly ResolvedWorkout[]
): { template: RawWorkoutTemplate; options: PlanCreateOptions } {
  const dayNames: Record<string, string> = {};
  const exercises: RawWorkoutTemplateExercise[] = [];

  workouts.forEach((workout, index) => {
    const day = index + 1;
    if (workout.name) {
      dayNames[String(day)] = workout.name;
    }

    for (const exercise of workout.exercises) {
      exercises.push({
        exerciseId: exercise.exerciseId,
        day,
        sets: exercise.sets,
        reps: exercise.reps,
        ...(exercise.minReps === undefined ? {} : { minReps: exercise.minReps }),
        ...(exercise.weightKg === undefined ? {} : { weightKg: exercise.weightKg }),
        ...(exercise.restSeconds === undefined ? {} : { restTimeAfter: exercise.restSeconds }),
        ...(exercise.notes ? { notes: exercise.notes } : {}),
        ...(exercise.supersetGroup ? { supersetGroup: exercise.supersetGroup } : {}),
      });
    }
  });

  return {
    template: {
      title: plan.title,
      ...(plan.description ? { description: plan.description } : {}),
      ...(plan.difficulty ? { difficulty: plan.difficulty } : {}),
      ...(Object.keys(dayNames).length > 0 ? { dayNames } : {}),
      exercises,
    },
    options: {
      markSuggestedWeights: marksSuggestedWeights(plan),
      ...(workouts.length <= plan.weekDays.length
        ? { cycleType: 'weekly' as const, weekDays: plan.weekDays }
        : {}),
    },
  };
}
