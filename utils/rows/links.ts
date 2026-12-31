export type Bond = 'partOf' | 'needs' | 'mentions';

export interface Link {
  to: string;
  bond: Bond;
}

const partOf = (to: string): Link => ({ to, bond: 'partOf' });
const needs = (to: string): Link => ({ to, bond: 'needs' });
const mentions = (to: string): Link => ({ to, bond: 'mentions' });
const notALink = null;
const mayPointAtNothing = null;

export const LINKS: Readonly<Record<string, Readonly<Record<string, Link | null>>>> = {
  meal_foods: {
    meal_id: partOf('meals'),
    food_id: needs('foods'),
    portion_id: mentions('food_portions'),
  },
  meal_subrecipes: { meal_id: partOf('meals'), subrecipe_meal_id: needs('meals') },
  meal_food_portions: { meal_id: needs('meals'), food_portion_id: needs('food_portions') },
  food_food_portions: { food_id: needs('foods'), food_portion_id: needs('food_portions') },
  food_aliases: { food_id: needs('foods'), meal_id: needs('meals') },
  food_portions: { owner_id: mayPointAtNothing },
  foods: { external_id: notALink },

  exercises: { catalogue_origin_id: notALink },
  exercise_muscles: { exercise_id: needs('exercises'), muscle_id: needs('muscles') },
  exercise_aliases: { exercise_id: needs('exercises') },
  exercise_restrictions: { exercise_id: needs('exercises') },
  exercise_user_settings: { exercise_id: needs('exercises') },
  exercise_goals: { exercise_id: needs('exercises') },

  workout_template_exercises: {
    template_id: partOf('workout_templates'),
    exercise_id: needs('exercises'),
    group_id: notALink,
  },
  workout_template_sets: { template_exercise_id: partOf('workout_template_exercises') },
  schedules: { template_id: needs('workout_templates') },
  workout_plan_templates: {
    plan_id: needs('workout_plans'),
    template_id: needs('workout_templates'),
  },

  workout_logs: {
    template_id: mentions('workout_templates'),
    plan_id: mentions('workout_plans'),
    external_id: notALink,
    import_batch_id: notALink,
  },
  workout_log_exercises: {
    workout_log_id: partOf('workout_logs'),
    exercise_id: needs('exercises'),
    replaced_exercise_id: mentions('exercises'),
    template_exercise_id: mentions('workout_template_exercises'),
    group_id: notALink,
    superset_slot_id: notALink,
  },
  workout_log_sets: { log_exercise_id: partOf('workout_log_exercises') },

  nutrition_logs: {
    food_id: mentions('foods'),
    portion_id: mentions('food_portions'),
    external_id: notALink,
    group_id: notALink,
  },
  saved_for_later_items: {
    group_id: partOf('saved_for_later_groups'),
    food_id: mentions('foods'),
    portion_id: mentions('food_portions'),
    original_group_id: notALink,
  },
  nutrition_checkins: { nutrition_goal_id: needs('nutrition_goals') },
  nutrition_target_periods: {
    nutrition_goal_id: needs('nutrition_goals'),
    source_review_id: mentions('weekly_reviews'),
  },
  weekly_reviews: { nutrition_goal_id: mentions('nutrition_goals') },

  user_metrics: {
    supplement_id: needs('supplements'),
    scale_reading_id: mentions('scale_readings'),
    external_id: notALink,
  },
  user_metrics_notes: { user_metric_id: needs('user_metrics') },
  scale_readings: { ble_device_id: mayPointAtNothing },
  ble_devices: { device_id: notALink },

  period_logs: { menstrual_cycle_id: needs('menstrual_cycles') },
  cycle_periods: { cycle_id: needs('menstrual_cycles') },
  cycle_contexts: { cycle_id: needs('menstrual_cycles') },

  users: { sync_id: notALink, external_account_id: notALink },
  nutrition_health_ownership: { record_id: notALink },
  cloud_rows: { row_id: notALink, wire_id: notALink },
};

export const NEVER_LEFT_OUT: ReadonlySet<string> = new Set([
  'exercises',
  'food_portions',
  'foods',
  'menstrual_cycles',
  'muscles',
  'users',
]);

export const linkIn = (table: string, column: string): Link | null =>
  LINKS[table]?.[column] ?? null;

export interface HeldLink extends Link {
  column: string;
  id: string;
}

export function linksOf(table: string, row: Readonly<Record<string, unknown>>): HeldLink[] {
  return Object.entries(LINKS[table] ?? {}).flatMap(([column, link]) => {
    const id = row[column];
    return link && typeof id === 'string' && id !== '' ? [{ ...link, column, id }] : [];
  });
}
