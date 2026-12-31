import type { SyncedTableName } from '@/utils/cloud/syncedTables';

export const UPLOAD_ORDER: readonly (readonly SyncedTableName[])[] = [
  ['users', 'settings', 'supplements', 'gyms', 'ai_custom_prompts'],
  ['foods', 'food_portions', 'food_food_portions', 'food_aliases'],
  ['meals', 'meal_foods', 'meal_food_portions', 'meal_subrecipes'],
  ['nutrition_goals', 'nutrition_target_periods', 'exercise_goals'],
  [
    'exercises',
    'exercise_muscles',
    'exercise_aliases',
    'exercise_restrictions',
    'exercise_user_settings',
  ],
  ['workout_templates', 'workout_template_exercises', 'workout_template_sets', 'schedules'],
  ['workout_plans', 'workout_plan_templates'],
  ['nutrition_logs'],
  ['workout_logs', 'workout_log_exercises', 'workout_log_sets'],
  ['user_metrics', 'user_metrics_notes', 'scale_readings', 'fasted_days'],
  ['weekly_reviews', 'nutrition_checkins'],
  ['saved_for_later_groups', 'saved_for_later_items', 'meal_prep_records'],
  ['notes'],
  ['chat_messages'],
];

export const HELD_BY: Partial<Record<SyncedTableName, { table: SyncedTableName; column: string }>> =
  {
    meal_foods: { table: 'meals', column: 'meal_id' },
    meal_food_portions: { table: 'meals', column: 'meal_id' },
    meal_subrecipes: { table: 'meals', column: 'meal_id' },
    workout_template_exercises: { table: 'workout_templates', column: 'template_id' },
    workout_template_sets: { table: 'workout_template_exercises', column: 'template_exercise_id' },
    schedules: { table: 'workout_templates', column: 'template_id' },
    workout_plan_templates: { table: 'workout_plans', column: 'plan_id' },
    workout_log_exercises: { table: 'workout_logs', column: 'workout_log_id' },
    workout_log_sets: { table: 'workout_log_exercises', column: 'log_exercise_id' },
  };

export const ONE_DOCUMENT_PER_ROW: ReadonlySet<SyncedTableName> = new Set([
  'meals',
  'workout_templates',
  'workout_plans',
  'workout_logs',
]);
