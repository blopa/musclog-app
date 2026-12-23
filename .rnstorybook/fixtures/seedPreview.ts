import type { Model } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import { markDbReady } from '@/database/dbReady';
import { encryptDatabaseValue } from '@/utils/encryption';

type Raw = Record<string, string | number | boolean | null>;
const now = Date.now();
const day = new Date();
day.setHours(12, 0, 0, 0);
const today = day.valueOf();

async function seed(table: string, id: string, data: Raw) {
  await database.get<Model>(table).create((row) => {
    row._raw.id = id;
    Object.assign(row._raw, { created_at: now, updated_at: now }, data);
  });
}

let initialized: Promise<void> | null = null;
export function seedPreview() {
  initialized ??= database
    .write(async () => {
      await seed('users', 'storybook-user', {
        full_name: 'Alex Example',
        gender: 'other',
        fitness_goal: 'strength',
        weight_goal: 'maintain',
        activity_level: 3,
        lifting_experience: 'intermediate',
        date_of_birth: new Date(1992, 0, 1).valueOf(),
        sync_id: 'storybook-user',
      });
      for (const [id, name, calories, protein, carbs, fat, fiber] of [
        ['storybook-food-rice', 'Cooked rice', 130, 2.7, 28, 0.3, 0.4],
        ['storybook-food-chicken', 'Chicken breast', 165, 31, 0, 3.6, 0],
      ] as const) {
        await seed('foods', id, {
          name,
          calories,
          protein,
          carbs,
          fat,
          fiber,
          source: 'local',
          nutrition_basis: 'per_100g',
          is_favorite: true,
          is_ai_generated: false,
        });
      }

      await seed('food_portions', 'storybook-portion-100g', {
        name: '100 g',
        gram_weight: 100,
        source: 'user',
        kind: 'weight',
        scope: 'global',
      });
      await seed('food_food_portions', 'storybook-rice-portion', {
        food_id: 'storybook-food-rice',
        food_portion_id: 'storybook-portion-100g',
        is_default: true,
      });
      await seed('meals', 'storybook-meal', {
        name: 'Chicken and rice',
        description: 'Synthetic meal for component previews',
        is_favorite: true,
        is_ai_generated: false,
        recipe_servings_count: 1,
        nutrition_basis: 'per_serving',
        serving_grams: 300,
      });
      await seed('meal_foods', 'storybook-meal-rice', {
        meal_id: 'storybook-meal',
        food_id: 'storybook-food-rice',
        amount: 150,
      });
      await seed('meal_foods', 'storybook-meal-chicken', {
        meal_id: 'storybook-meal',
        food_id: 'storybook-food-chicken',
        amount: 150,
      });
      await seed('nutrition_logs', 'storybook-food-log', {
        food_id: 'storybook-food-rice',
        date: today,
        timezone: '+00:00',
        type: 'lunch',
        amount: 150,
      });
      await seed('supplements', 'storybook-supplement', { name: 'Creatine', has_reminder: true });
      await seed('food_aliases', 'storybook-chicken-alias', {
        alias: 'chicken',
        display_name: 'Chicken',
        food_id: 'storybook-food-chicken',
      });
      for (const [type, value, unit] of [
        ['weight', '75', 'kg'],
        ['height', '180', 'cm'],
        ['body_fat', '20', '%'],
      ] as const) {
        await seed('user_metrics', 'storybook-metric-' + type, {
          type,
          value: await encryptDatabaseValue(value),
          unit: await encryptDatabaseValue(unit),
          date: today - 86400000,
          timezone: '+00:00',
        });
      }

      for (const id of ['storybook-exercise-bench', 'storybook-exercise']) {
        await seed('exercises', id, {
          name: 'Barbell Bench Press - Medium Grip',
          description: 'Synthetic exercise',
          muscle_group: 'chest',
          equipment_type: 'barbell',
          mechanic_type: 'compound',
          load_multiplier: 1,
          source: 'user',
          search_text: 'barbell bench press medium grip',
        });
      }

      await seed('workout_templates', 'storybook-workout-template', {
        name: 'Upper body strength',
        description: 'Preview template',
        is_archived: false,
      });
      await seed('workout_template_exercises', 'storybook-template-exercise', {
        template_id: 'storybook-workout-template',
        exercise_id: 'storybook-exercise-bench',
        exercise_order: 1,
      });
      await seed('workout_template_sets', 'storybook-template-set', {
        template_exercise_id: 'storybook-template-exercise',
        target_reps: 8,
        target_weight: 60,
        rest_time_after: 90,
        set_order: 1,
        set_type: 'working',
      });
      await seed('workout_plans', 'storybook-plan', {
        name: 'Strength plan',
        description: 'Synthetic workout plan',
        cycle_type: 'rotating',
        is_archived: false,
      });
      await seed('workout_plan_templates', 'storybook-plan-template', {
        plan_id: 'storybook-plan',
        template_id: 'storybook-workout-template',
        position: 1,
      });
      await seed('workout_logs', 'storybook-workout-log', {
        template_id: 'storybook-workout-template',
        plan_id: 'storybook-plan',
        workout_name: 'Upper body strength',
        started_at: today - 3600000,
        completed_at: today,
        timezone: '+00:00',
        total_volume: 480,
        calories_burned: 220,
        type: 'strength',
      });
      await seed('workout_log_exercises', 'storybook-log-exercise', {
        workout_log_id: 'storybook-workout-log',
        exercise_id: 'storybook-exercise-bench',
        template_exercise_id: 'storybook-template-exercise',
        exercise_order: 1,
      });
      await seed('workout_log_sets', 'storybook-log-set', {
        log_exercise_id: 'storybook-log-exercise',
        weight: 60,
        reps: 8,
        rest_time_after: 90,
        reps_in_reserve: 2,
        completion_status: 'performed',
        set_type: 'working',
        set_order: 1,
        partials: 0,
      });
      await seed('gyms', 'storybook-gym', {
        name: 'Preview gym',
        bar_weight_kg: 20,
        plates_json: '[20,10,5,2.5,1.25]',
        weight_increment_kg: 2.5,
        equipment_json: '[]',
        weight_unit: 'kg',
      });
      await seed('nutrition_goals', 'storybook-goal', {
        total_calories: 2200,
        protein: 160,
        carbs: 250,
        fats: 65,
        fiber: 32,
        eating_phase: 'maintain',
        target_weight: 75,
        is_dynamic: false,
        timezone: '+00:00',
      });
      await seed('nutrition_checkins', 'storybook-checkin', {
        nutrition_goal_id: 'storybook-goal',
        checkin_date: today,
        timezone: '+00:00',
        target_weight: 75,
        status: 'pending',
      });
    })
    .then(() => {
      markDbReady();
    });
  return initialized;
}
