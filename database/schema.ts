import { appSchema, tableSchema } from '@nozbe/watermelondb';

import { CURRENT_DATABASE_VERSION } from '@/constants/database';

import { cloudRowsTable } from './cloudRowsSchema';
import { mealPrepTable } from './mealPrepSchema';
import { nutritionHealthOwnershipTable } from './nutritionHealthSchema';
import { weeklyReviewSchemaTables } from './weeklyReviewSchema';

export const schema = appSchema({
  version: CURRENT_DATABASE_VERSION,
  tables: [
    tableSchema(nutritionHealthOwnershipTable),
    tableSchema(mealPrepTable),
    tableSchema(cloudRowsTable),
    ...weeklyReviewSchemaTables.map(tableSchema),
    tableSchema({
      name: 'exercises',
      columns: [
        { name: 'name', type: 'string' },
        { name: 'description', type: 'string' },
        { name: 'image_url', type: 'string', isOptional: true },
        { name: 'muscle_group', type: 'string', isIndexed: true },
        { name: 'equipment_type', type: 'string', isIndexed: true },
        { name: 'mechanic_type', type: 'string' },
        { name: 'source', type: 'string', isOptional: true },
        { name: 'catalogue_origin_id', type: 'string', isOptional: true, isIndexed: true },
        { name: 'load_multiplier', type: 'number' },
        { name: 'order_index', type: 'number', isOptional: true },
        { name: 'search_text', type: 'string', isOptional: true },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'exercise_goals',
      columns: [
        { name: 'exercise_id', type: 'string', isOptional: true, isIndexed: true },
        { name: 'exercise_name_snapshot', type: 'string', isOptional: true },

        { name: 'goal_type', type: 'string', isIndexed: true },

        { name: 'target_weight', type: 'number', isOptional: true },
        { name: 'baseline_1rm', type: 'number', isOptional: true },

        { name: 'target_sessions_per_week', type: 'number', isOptional: true },

        { name: 'target_steps_per_day', type: 'number', isOptional: true },
        { name: 'target_distance_m', type: 'number', isOptional: true },
        { name: 'target_duration_s', type: 'number', isOptional: true },
        { name: 'target_pace_ms_per_m', type: 'number', isOptional: true },

        { name: 'target_date', type: 'string', isOptional: true },
        { name: 'timezone', type: 'string', isOptional: true },
        { name: 'notes', type: 'string', isOptional: true },

        { name: 'effective_until', type: 'number', isOptional: true },

        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'workout_templates',
      columns: [
        { name: 'name', type: 'string' },
        { name: 'description', type: 'string', isOptional: true },
        { name: 'workout_insights_type', type: 'string', isOptional: true },
        { name: 'icon', type: 'string', isOptional: true },
        { name: 'type', type: 'string', isOptional: true },
        { name: 'week_days_json', type: 'string', isOptional: true },
        { name: 'is_archived', type: 'boolean' },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'workout_plans',
      columns: [
        { name: 'name', type: 'string' },
        { name: 'description', type: 'string', isOptional: true },
        { name: 'cycle_type', type: 'string' },
        { name: 'icon', type: 'string', isOptional: true },
        { name: 'difficulty', type: 'string', isOptional: true },
        { name: 'is_archived', type: 'boolean', isOptional: true },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'workout_plan_templates',
      columns: [
        { name: 'plan_id', type: 'string', isIndexed: true },
        { name: 'template_id', type: 'string', isIndexed: true },
        { name: 'week_days_json', type: 'string', isOptional: true },
        { name: 'position', type: 'number' },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'schedules',
      columns: [
        { name: 'template_id', type: 'string', isIndexed: true },
        { name: 'day_of_week', type: 'string' },
        { name: 'reminder_time', type: 'string', isOptional: true },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'workout_template_exercises',
      columns: [
        { name: 'template_id', type: 'string', isIndexed: true },
        { name: 'exercise_id', type: 'string', isIndexed: true },
        { name: 'notes', type: 'string', isOptional: true },
        { name: 'exercise_order', type: 'number' },
        { name: 'group_id', type: 'string', isOptional: true, isIndexed: true },
        { name: 'progression_json', type: 'string', isOptional: true },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'workout_template_sets',
      columns: [
        { name: 'template_exercise_id', type: 'string', isIndexed: true },
        { name: 'target_reps', type: 'number' },
        { name: 'target_weight', type: 'number' },
        { name: 'rest_time_after', type: 'number', isOptional: true },
        { name: 'set_order', type: 'number' },
        { name: 'set_type', type: 'string' },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'workout_logs',
      columns: [
        { name: 'template_id', type: 'string', isIndexed: true },
        { name: 'plan_id', type: 'string', isOptional: true, isIndexed: true },
        { name: 'external_id', type: 'string', isOptional: true, isIndexed: true },
        { name: 'workout_name', type: 'string' },
        { name: 'session_variant', type: 'string', isOptional: true },
        { name: 'started_at', type: 'number', isIndexed: true },
        { name: 'completed_at', type: 'number', isOptional: true },
        { name: 'timezone', type: 'string', isOptional: true },
        { name: 'total_volume', type: 'number', isOptional: true },
        { name: 'calories_burned', type: 'number', isOptional: true },
        { name: 'icon', type: 'string', isOptional: true },
        { name: 'type', type: 'string', isOptional: true },
        { name: 'exhaustion_level', type: 'number' },
        { name: 'workout_score', type: 'number' },
        { name: 'notes', type: 'string', isOptional: true },
        { name: 'distance_m', type: 'number', isOptional: true },
        { name: 'activity', type: 'string', isOptional: true },
        { name: 'import_source', type: 'string', isOptional: true },
        { name: 'import_key', type: 'string', isOptional: true, isIndexed: true },
        { name: 'import_batch_id', type: 'string', isOptional: true, isIndexed: true },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'workout_log_exercises',
      columns: [
        { name: 'workout_log_id', type: 'string', isIndexed: true },
        { name: 'exercise_id', type: 'string', isIndexed: true },
        { name: 'template_exercise_id', type: 'string', isOptional: true, isIndexed: true },
        { name: 'notes', type: 'string', isOptional: true },
        { name: 'exercise_order', type: 'number' },
        { name: 'group_id', type: 'string', isOptional: true, isIndexed: true },
        { name: 'replaced_exercise_id', type: 'string', isOptional: true },
        { name: 'substitution_reason', type: 'string', isOptional: true },
        { name: 'superset_slot_id', type: 'string', isOptional: true },
        { name: 'progression_json', type: 'string', isOptional: true },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'workout_log_sets',
      columns: [
        { name: 'log_exercise_id', type: 'string', isIndexed: true },
        { name: 'reps', type: 'number' },
        { name: 'weight', type: 'number' },
        { name: 'partials', type: 'number', isOptional: true },
        { name: 'notes', type: 'string', isOptional: true },
        { name: 'rest_time_after', type: 'number' },
        { name: 'reps_in_reserve', type: 'number' },
        { name: 'completion_status', type: 'string', isOptional: true, isIndexed: true },
        { name: 'difficulty_level', type: 'number', isOptional: true },
        { name: 'is_skipped', type: 'boolean', isOptional: true },
        { name: 'set_type', type: 'string' },
        { name: 'set_order', type: 'number' },
        { name: 'rep_data_json', type: 'string', isOptional: true },
        { name: 'adjustment_json', type: 'string', isOptional: true },
        { name: 'prescription_json', type: 'string', isOptional: true },
        { name: 'rir_recorded', type: 'boolean', isOptional: true },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'foods',
      columns: [
        { name: 'is_ai_generated', type: 'boolean' },
        { name: 'name', type: 'string', isIndexed: true },
        { name: 'brand', type: 'string', isOptional: true, isIndexed: true },
        { name: 'barcode', type: 'string', isOptional: true, isIndexed: true },
        { name: 'description', type: 'string', isOptional: true },

        { name: 'calories', type: 'number' },
        { name: 'protein', type: 'number' },
        { name: 'carbs', type: 'number' },
        { name: 'fat', type: 'number' },
        { name: 'fiber', type: 'number' },
        { name: 'external_id', type: 'string', isOptional: true, isIndexed: true },

        { name: 'nutriscore', type: 'string', isOptional: true, isIndexed: true },
        { name: 'ecoscore', type: 'string', isOptional: true, isIndexed: true },
        { name: 'nova_group', type: 'number', isOptional: true, isIndexed: true },

        { name: 'micros_json', type: 'string', isOptional: true },

        { name: 'labels_json', type: 'string', isOptional: true },

        { name: 'is_favorite', type: 'boolean' },
        { name: 'source', type: 'string', isOptional: true },
        { name: 'image_url', type: 'string', isOptional: true },
        { name: 'nutrition_basis', type: 'string', isOptional: true },
        { name: 'grams_per_ml', type: 'number', isOptional: true },

        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'food_portions',
      columns: [
        { name: 'name', type: 'string' },
        { name: 'gram_weight', type: 'number', isOptional: true },
        { name: 'icon', type: 'string', isOptional: true },
        { name: 'source', type: 'string', isOptional: true },
        { name: 'kind', type: 'string', isOptional: true },
        { name: 'scope', type: 'string', isOptional: true },
        { name: 'owner_type', type: 'string', isOptional: true },
        { name: 'owner_id', type: 'string', isOptional: true, isIndexed: true },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'food_food_portions',
      columns: [
        { name: 'food_id', type: 'string', isIndexed: true },
        { name: 'food_portion_id', type: 'string', isIndexed: true },
        { name: 'is_default', type: 'boolean' },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'meals',
      columns: [
        { name: 'is_ai_generated', type: 'boolean' },
        { name: 'name', type: 'string' },
        { name: 'description', type: 'string', isOptional: true },
        { name: 'image_url', type: 'string', isOptional: true },
        { name: 'is_favorite', type: 'boolean' },
        { name: 'is_archived', type: 'boolean', isOptional: true },
        { name: 'prepared_weight_grams', type: 'number', isOptional: true },
        { name: 'nutrition_basis', type: 'string', isOptional: true },
        { name: 'recipe_servings_count', type: 'number', isOptional: true },
        { name: 'default_portion_name', type: 'string', isOptional: true },
        { name: 'serving_grams', type: 'number', isOptional: true },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'meal_food_portions',
      columns: [
        { name: 'meal_id', type: 'string', isIndexed: true },
        { name: 'food_portion_id', type: 'string', isIndexed: true },
        { name: 'is_default', type: 'boolean' },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'meal_foods',
      columns: [
        { name: 'meal_id', type: 'string', isIndexed: true },
        { name: 'food_id', type: 'string', isIndexed: true },

        { name: 'amount', type: 'number' },
        { name: 'portion_id', type: 'string', isOptional: true },
        { name: 'entered_unit', type: 'string', isOptional: true },
        { name: 'entered_amount', type: 'number', isOptional: true },

        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'meal_subrecipes',
      columns: [
        { name: 'meal_id', type: 'string', isIndexed: true },
        { name: 'subrecipe_meal_id', type: 'string', isIndexed: true },
        { name: 'amount_g', type: 'number' },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'nutrition_logs',
      columns: [
        { name: 'food_id', type: 'string', isIndexed: true },
        { name: 'type', type: 'string' },
        { name: 'external_id', type: 'string', isOptional: true, isIndexed: true },

        { name: 'amount', type: 'number' },
        { name: 'portion_id', type: 'string', isOptional: true },
        { name: 'entered_unit', type: 'string', isOptional: true },
        { name: 'entered_amount', type: 'number', isOptional: true },

        { name: 'logged_food_name', type: 'string', isOptional: true },
        { name: 'logged_calories', type: 'string' },
        { name: 'logged_protein', type: 'string' },
        { name: 'logged_carbs', type: 'string' },
        { name: 'logged_fat', type: 'string' },
        { name: 'logged_fiber', type: 'string' },
        { name: 'logged_nutriscore', type: 'string', isOptional: true },
        { name: 'logged_ecoscore', type: 'string', isOptional: true },
        { name: 'logged_nova_group', type: 'number', isOptional: true },
        { name: 'logged_micros_json', type: 'string', isOptional: true },
        { name: 'snapshot_basis', type: 'string', isOptional: true },

        { name: 'group_id', type: 'string', isOptional: true },
        { name: 'logged_meal_name', type: 'string', isOptional: true },

        { name: 'date', type: 'number', isIndexed: true },
        { name: 'timezone', type: 'string', isOptional: true },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'user_metrics',
      columns: [
        { name: 'type', type: 'string', isIndexed: true },
        { name: 'external_id', type: 'string', isOptional: true, isIndexed: true },
        { name: 'supplement_id', type: 'string', isOptional: true, isIndexed: true },
        { name: 'value', type: 'string' },
        { name: 'unit', type: 'string', isOptional: true },
        { name: 'date', type: 'number', isIndexed: true },
        { name: 'timezone', type: 'string' },
        { name: 'scale_reading_id', type: 'string', isOptional: true, isIndexed: true },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'supplements',
      columns: [
        { name: 'name', type: 'string', isIndexed: true },
        { name: 'has_reminder', type: 'boolean' },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'user_metrics_notes',
      columns: [
        { name: 'user_metric_id', type: 'string', isIndexed: true },
        { name: 'note', type: 'string' },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'menstrual_cycles',
      columns: [
        { name: 'avg_cycle_length', type: 'number' },
        { name: 'avg_period_duration', type: 'number' },
        { name: 'use_hormonal_birth_control', type: 'boolean' },
        { name: 'birth_control_type', type: 'string', isOptional: true },
        { name: 'last_period_start_date', type: 'number' },
        { name: 'timezone', type: 'string', isOptional: true },
        { name: 'sync_goal', type: 'string', isOptional: true },
        { name: 'life_stage', type: 'string', isOptional: true },
        { name: 'is_active', type: 'boolean' },
        { name: 'config', type: 'string', isOptional: true },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'period_logs',
      columns: [
        { name: 'menstrual_cycle_id', type: 'string', isIndexed: true },
        { name: 'start_date', type: 'number' },
        { name: 'end_date', type: 'number', isOptional: true },
        { name: 'notes', type: 'string', isOptional: true },
        { name: 'timezone', type: 'string', isOptional: true },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'cycle_periods',
      columns: [
        { name: 'cycle_id', type: 'string', isIndexed: true },
        { name: 'payload', type: 'string' },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'cycle_day_logs',
      columns: [
        { name: 'payload', type: 'string' },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'cycle_contexts',
      columns: [
        { name: 'cycle_id', type: 'string', isIndexed: true },
        { name: 'payload', type: 'string' },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'fasted_days',
      columns: [
        { name: 'date', type: 'number' },
        { name: 'timezone', type: 'string', isOptional: true },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'notes',
      columns: [
        { name: 'title', type: 'string', isOptional: true },
        { name: 'body', type: 'string' },
        { name: 'created_at', type: 'number', isIndexed: true },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'settings',
      columns: [
        { name: 'type', type: 'string', isIndexed: true },
        { name: 'value', type: 'string' },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'debug_dump',
      columns: [
        { name: 'provider', type: 'string', isIndexed: true },
        { name: 'direction', type: 'string', isIndexed: true },
        { name: 'operation', type: 'string', isIndexed: true },
        { name: 'payload_json', type: 'string' },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'users',
      columns: [
        { name: 'full_name', type: 'string' },
        { name: 'email', type: 'string', isOptional: true },
        { name: 'date_of_birth', type: 'number', isOptional: true },
        { name: 'gender', type: 'string' },
        { name: 'handedness', type: 'string', isOptional: true },
        { name: 'fitness_goal', type: 'string' },
        { name: 'weight_goal', type: 'string' },
        { name: 'activity_level', type: 'number' },
        { name: 'lifting_experience', type: 'string' },
        { name: 'avatar_icon', type: 'string', isOptional: true },
        { name: 'avatar_color', type: 'string', isOptional: true },
        { name: 'sync_id', type: 'string', isIndexed: true },
        { name: 'external_account_id', type: 'string', isIndexed: true, isOptional: true },
        { name: 'external_account_provider', type: 'string', isOptional: true },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'nutrition_goals',
      columns: [
        { name: 'total_calories', type: 'number' },
        { name: 'protein', type: 'number' },
        { name: 'carbs', type: 'number' },
        { name: 'fats', type: 'number' },
        { name: 'fiber', type: 'number' },
        { name: 'eating_phase', type: 'string' },
        { name: 'target_weight', type: 'number' },
        { name: 'target_body_fat', type: 'number', isOptional: true },
        { name: 'target_bmi', type: 'number', isOptional: true },
        { name: 'target_ffmi', type: 'number', isOptional: true },
        { name: 'target_date', type: 'number', isOptional: true },
        { name: 'timezone', type: 'string', isOptional: true },
        { name: 'effective_until', type: 'number', isOptional: true },
        { name: 'is_dynamic', type: 'boolean', isOptional: true },
        { name: 'target_mode', type: 'string', isOptional: true },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'nutrition_checkins',
      columns: [
        { name: 'nutrition_goal_id', type: 'string', isIndexed: true },
        { name: 'checkin_date', type: 'number', isIndexed: true },
        { name: 'timezone', type: 'string', isOptional: true },
        { name: 'target_weight', type: 'number' },
        { name: 'target_body_fat', type: 'number', isOptional: true },
        { name: 'target_bmi', type: 'number', isOptional: true },
        { name: 'target_ffmi', type: 'number', isOptional: true },
        { name: 'status', type: 'string', isOptional: true },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'chat_messages',
      columns: [
        { name: 'sender', type: 'string' },
        { name: 'message', type: 'string' },
        { name: 'message_type', type: 'string' },
        { name: 'context', type: 'string' },
        { name: 'payload_json', type: 'string', isOptional: true },
        { name: 'summarized_message', type: 'string', isOptional: true },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'saved_for_later_groups',
      columns: [
        { name: 'name', type: 'string' },
        { name: 'note', type: 'string', isOptional: true },
        { name: 'original_meal_type', type: 'string' },
        { name: 'original_date', type: 'number' },
        { name: 'timezone', type: 'string', isOptional: true },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'saved_for_later_items',
      columns: [
        { name: 'group_id', type: 'string', isIndexed: true },
        { name: 'food_id', type: 'string', isOptional: true, isIndexed: true },
        { name: 'amount', type: 'number' },
        { name: 'portion_id', type: 'string', isOptional: true },
        { name: 'logged_food_name', type: 'string', isOptional: true },
        { name: 'logged_calories', type: 'string' },
        { name: 'logged_protein', type: 'string' },
        { name: 'logged_carbs', type: 'string' },
        { name: 'logged_fat', type: 'string' },
        { name: 'logged_fiber', type: 'string' },
        { name: 'logged_micros_json', type: 'string', isOptional: true },
        { name: 'logged_meal_name', type: 'string', isOptional: true },
        { name: 'original_group_id', type: 'string', isOptional: true },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'ai_custom_prompts',
      columns: [
        { name: 'name', type: 'string' },
        { name: 'content', type: 'string' },
        { name: 'context', type: 'string' },
        { name: 'type', type: 'string' },
        { name: 'is_active', type: 'boolean' },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'muscles',
      columns: [
        { name: 'name', type: 'string', isIndexed: true },
        { name: 'muscle_group', type: 'string', isIndexed: true },
        { name: 'display_name', type: 'string' },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'exercise_muscles',
      columns: [
        { name: 'exercise_id', type: 'string', isIndexed: true },
        { name: 'muscle_id', type: 'string', isIndexed: true },
        { name: 'role', type: 'string' },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'exercise_aliases',
      columns: [
        { name: 'exercise_id', type: 'string', isIndexed: true },
        { name: 'alias', type: 'string' },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'food_aliases',
      columns: [
        { name: 'alias', type: 'string', isIndexed: true },
        { name: 'food_id', type: 'string', isIndexed: true },
        { name: 'meal_id', type: 'string', isOptional: true, isIndexed: true },
        { name: 'display_name', type: 'string', isOptional: true },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'gyms',
      columns: [
        { name: 'name', type: 'string' },
        { name: 'bar_weight_kg', type: 'number' },
        { name: 'plates_json', type: 'string' },
        { name: 'weight_increment_kg', type: 'number' },
        { name: 'equipment_json', type: 'string' },
        { name: 'weight_unit', type: 'string', isOptional: true },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'exercise_restrictions',
      columns: [
        { name: 'exercise_id', type: 'string', isIndexed: true },
        { name: 'kind', type: 'string' },
        { name: 'note', type: 'string', isOptional: true },
        { name: 'expires_at', type: 'number', isOptional: true },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'exercise_user_settings',
      columns: [
        { name: 'exercise_id', type: 'string', isIndexed: true },
        { name: 'weight_unit', type: 'string', isOptional: true },
        { name: 'note', type: 'string', isOptional: true },
        { name: 'rep_ceiling', type: 'number', isOptional: true },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'ble_devices',
      columns: [
        { name: 'device_id', type: 'string', isIndexed: true },
        { name: 'name', type: 'string' },
        { name: 'nickname', type: 'string', isOptional: true },
        { name: 'last_connected_at', type: 'number', isOptional: true },
        { name: 'kind', type: 'string', isOptional: true },
        { name: 'adapter', type: 'string', isOptional: true },
        { name: 'settings_json', type: 'string', isOptional: true },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),

    tableSchema({
      name: 'scale_readings',
      columns: [
        { name: 'ble_device_id', type: 'string', isIndexed: true },
        { name: 'measured_at', type: 'number', isIndexed: true },
        { name: 'timezone', type: 'string' },
        { name: 'payload', type: 'string' },
        { name: 'memory_key', type: 'string', isOptional: true, isIndexed: true },
        { name: 'status', type: 'string' },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),
  ],
});
