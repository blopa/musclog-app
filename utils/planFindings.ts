import type { GenerateMealPlanResponse } from '@/utils/coachNutritionTypes';

import type { CalculateVolumeResponse, GenerateWorkoutPlanResponse } from './coachAI';
import { ingredientMacroProblems } from './mealPlausibility';
import { prompts, promptText } from './promptText';

const MAX_SETS = 10;
const MAX_REPS = 50;
const MEAL_PLAN_TARGET_SHARE = 0.1;

const isCount = (value: unknown, max: number) =>
  typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= max;

export function workoutPlanFindings(plan: GenerateWorkoutPlanResponse): string[] {
  const findings: string[] = [];
  const workouts = plan.workoutPlan ?? [];
  if (workouts.length === 0) {
    findings.push(prompts.planFindings.noWorkouts);
  }

  workouts.forEach((workout, index) => {
    const label = workout.title?.trim()
      ? `"${workout.title.trim()}"`
      : promptText(prompts.planFindings.workoutLabel, { number: index + 1 });
    const exercises = workout.exercises ?? [];
    if (exercises.length === 0) {
      findings.push(promptText(prompts.planFindings.noExercises, { label }));
    }

    const seen = new Set<string>();
    for (const exercise of exercises) {
      if (seen.has(exercise.exerciseId)) {
        findings.push(
          promptText(prompts.planFindings.duplicateExercise, {
            label,
            exerciseId: String(exercise.exerciseId),
          })
        );
      }

      seen.add(exercise.exerciseId);
      if (!isCount(exercise.sets, MAX_SETS)) {
        findings.push(
          promptText(prompts.planFindings.exerciseSets, {
            label,
            exerciseId: String(exercise.exerciseId),
            sets: String(exercise.sets),
          })
        );
      }

      if (!isCount(exercise.reps, MAX_REPS)) {
        findings.push(
          promptText(prompts.planFindings.exerciseReps, {
            label,
            exerciseId: String(exercise.exerciseId),
            reps: String(exercise.reps),
          })
        );
      }

      const percentage = exercise.oneRepMaxPercentage;
      if (typeof percentage === 'number' && (percentage < 0 || percentage > 100)) {
        findings.push(
          promptText(prompts.planFindings.exercisePercentage, {
            label,
            exerciseId: String(exercise.exerciseId),
            percentage,
          })
        );
      }
    }
  });

  return findings;
}

export type MealPlanTargets = { calories: number; protein: number };

export function mealPlanFindings(
  plan: GenerateMealPlanResponse,
  targets?: MealPlanTargets
): string[] {
  const findings: string[] = [];
  const meals = plan.meals ?? [];
  if (meals.length === 0) {
    findings.push(prompts.planFindings.noMeals);
  }

  const days = new Map<number, { calories: number; protein: number }>();
  for (const meal of meals) {
    const ingredients = meal.ingredients ?? [];
    if (ingredients.length === 0) {
      findings.push(
        promptText(prompts.planFindings.noIngredients, {
          day: String(meal.day),
          meal: String(meal.name),
        })
      );
    }

    for (const ingredient of ingredients) {
      if (ingredientMacroProblems(ingredient).length > 0) {
        findings.push(
          promptText(prompts.planFindings.ingredientNumbers, {
            day: String(meal.day),
            meal: String(meal.name),
            ingredient: String(ingredient.name),
          })
        );
      }
    }

    const day = days.get(meal.day) ?? { calories: 0, protein: 0 };
    for (const ingredient of ingredients) {
      day.calories += ingredient.kcal ?? 0;
      day.protein += ingredient.protein ?? 0;
    }

    days.set(meal.day, day);
  }

  if (targets) {
    for (const [day, totals] of days) {
      for (const key of ['calories', 'protein'] as const) {
        const target = targets[key];
        if (target > 0 && Math.abs(totals[key] - target) > MEAL_PLAN_TARGET_SHARE * target) {
          findings.push(
            promptText(
              key === 'calories'
                ? prompts.planFindings.dayCalories
                : prompts.planFindings.dayProtein,
              {
                day: String(day),
                total: Math.round(totals[key]),
                target: Math.round(target),
              }
            )
          );
        }
      }
    }
  }

  return findings;
}

export function workoutVolumeFindings(volume: CalculateVolumeResponse): string[] {
  const findings: string[] = [];
  for (const exercise of volume.workoutVolume ?? []) {
    const sets = exercise.sets ?? [];
    if (sets.length === 0) {
      findings.push(
        promptText(prompts.planFindings.volumeNoSets, { exerciseId: String(exercise.exerciseId) })
      );
    } else if (sets.length > MAX_SETS) {
      findings.push(
        promptText(prompts.planFindings.volumeSets, {
          exerciseId: String(exercise.exerciseId),
          sets: sets.length,
        })
      );
    }

    for (const set of sets) {
      if (!isCount(set.reps, MAX_REPS)) {
        findings.push(
          promptText(prompts.planFindings.volumeReps, {
            exerciseId: String(exercise.exerciseId),
            setId: String(set.setId),
            reps: String(set.reps),
          })
        );
      }

      if (typeof set.weight !== 'number' || !Number.isFinite(set.weight) || set.weight < 0) {
        findings.push(
          promptText(prompts.planFindings.volumeWeight, {
            exerciseId: String(exercise.exerciseId),
            setId: String(set.setId),
            weight: String(set.weight),
          })
        );
      }
    }
  }

  return findings;
}
