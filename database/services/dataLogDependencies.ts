import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import WorkoutLogExercise from '@/database/models/WorkoutLogExercise';
import WorkoutTemplateExercise from '@/database/models/WorkoutTemplateExercise';
import { fetchByIds } from '@/database/queryByIds';

const live = Q.where('deleted_at', Q.eq(null));

function count(table: string, field: string, id: string): Promise<number> {
  return database.get(table).query(Q.where(field, id), live).fetchCount();
}

export function mealDependencies(mealId: string): Promise<number> {
  return count('meal_foods', 'meal_id', mealId);
}

export async function foodDependencies(foodId: string): Promise<{ meals: number; logs: number }> {
  const [meals, logs] = await Promise.all([
    count('meal_foods', 'food_id', foodId),
    count('nutrition_logs', 'food_id', foodId),
  ]);
  return { meals, logs };
}

export async function foodPortionDependencies(
  portionId: string
): Promise<{ foods: number; meals: number; logs: number }> {
  const [foods, mealFoods, mealFoodPortions, logs] = await Promise.all([
    count('food_food_portions', 'food_portion_id', portionId),
    count('meal_foods', 'portion_id', portionId),
    count('meal_food_portions', 'food_portion_id', portionId),
    count('nutrition_logs', 'portion_id', portionId),
  ]);
  return { foods, meals: mealFoods + mealFoodPortions, logs };
}

export async function exerciseDependencies(
  exerciseId: string
): Promise<{ templates: number; logs: number }> {
  const [templateExercises, logExercises] = await Promise.all([
    database
      .get<WorkoutTemplateExercise>('workout_template_exercises')
      .query(Q.where('exercise_id', exerciseId), live)
      .fetch(),
    database
      .get<WorkoutLogExercise>('workout_log_exercises')
      .query(Q.where('exercise_id', exerciseId), live)
      .fetch(),
  ]);
  const [templateSets, logSets] = await Promise.all([
    fetchByIds(
      'workout_template_sets',
      'template_exercise_id',
      templateExercises.map(({ id }) => id),
      live
    ),
    fetchByIds(
      'workout_log_sets',
      'log_exercise_id',
      logExercises.map(({ id }) => id),
      live
    ),
  ]);
  return { templates: templateSets.length, logs: logSets.length };
}

export function workoutTemplateDependencies(templateId: string): Promise<number> {
  return count('schedules', 'template_id', templateId);
}
