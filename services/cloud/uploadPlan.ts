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
