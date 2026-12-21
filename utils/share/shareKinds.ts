import type { ShareRow } from '@/utils/share/shareEnvelope';
import { prepareWorkoutShareRecords } from '@/utils/share/workoutCatalogueCopies';

export type MusclogShareKind = 'food' | 'meal' | 'nutritionDay' | 'workout' | 'workoutPlan';

export type ShareForeignKeyTarget =
  | string
  | {
      polymorphic: {
        typeColumn: string;
        typeToTable: Record<string, string>;
      };
    };

export type ShareDedupeStrategy =
  'create' | 'food-identity' | 'portion-identity' | 'exercise-identity' | 'muscle-identity';

export type ShareEncryptStrategy = 'nutrition-log-snapshot';

export type ShareAssetStore = 'food' | 'meal' | 'exercise';

export interface ShareKindSpec {
  kind: MusclogShareKind;
  kindVersion: number;
  rootTable: null | string;
  tables: readonly string[];
  foreignKeys: Record<string, Record<string, ShareForeignKeyTarget>>;
  dedupe: Record<string, ShareDedupeStrategy>;
  columns: Record<string, readonly string[]>;
  encrypt?: Record<string, ShareEncryptStrategy>;
  regeneratedColumns?: Record<string, readonly string[]>;
  assetColumns: Record<string, readonly string[]>;
  assetStore: ShareAssetStore;
  dropWhenParentReused: Record<string, string>;
  pruneUnreferenced: readonly string[];
  forcedColumns: Record<string, Record<string, unknown>>;
  prepareRecords?: (records: Record<string, ShareRow[]>) => Record<string, ShareRow[]>;
  replaceable?: string;
}

export interface RootedShareKindSpec extends ShareKindSpec {
  rootTable: string;
}

const TIMESTAMP_COLUMNS = ['created_at', 'updated_at'] as const;

const FOOD_COLUMNS = [
  'is_ai_generated',
  'name',
  'brand',
  'barcode',
  'description',
  'calories',
  'protein',
  'carbs',
  'fat',
  'fiber',
  'external_id',
  'nutriscore',
  'ecoscore',
  'nova_group',
  'micros_json',
  'labels_json',
  'is_favorite',
  'source',
  'image_url',
  'nutrition_basis',
  'grams_per_ml',
  ...TIMESTAMP_COLUMNS,
] as const;

const FOOD_PORTION_COLUMNS = [
  'name',
  'gram_weight',
  'icon',
  'source',
  'kind',
  'scope',
  'owner_type',
  'owner_id',
  ...TIMESTAMP_COLUMNS,
] as const;

const FOOD_FOOD_PORTION_COLUMNS = [
  'food_id',
  'food_portion_id',
  'is_default',
  ...TIMESTAMP_COLUMNS,
] as const;

export const MEAL_SHARE_BASE_VERSION = 1;

export const MEAL_SHARE_NESTED_VERSION = 2;

export const MEAL_SHARE_SPEC: RootedShareKindSpec = {
  assetColumns: { meals: ['image_url'] },
  assetStore: 'meal',
  columns: {
    food_food_portions: FOOD_FOOD_PORTION_COLUMNS,
    food_portions: FOOD_PORTION_COLUMNS,
    foods: FOOD_COLUMNS,
    meal_food_portions: ['meal_id', 'food_portion_id', 'is_default', ...TIMESTAMP_COLUMNS],
    meal_foods: [
      'meal_id',
      'food_id',
      'amount',
      'portion_id',
      'entered_unit',
      'entered_amount',
      ...TIMESTAMP_COLUMNS,
    ],
    meal_subrecipes: ['meal_id', 'subrecipe_meal_id', 'amount_g', ...TIMESTAMP_COLUMNS],
    meals: [
      'is_ai_generated',
      'name',
      'description',
      'image_url',
      'is_favorite',
      'is_archived',
      'prepared_weight_grams',
      'nutrition_basis',
      'recipe_servings_count',
      'default_portion_name',
      'serving_grams',
      ...TIMESTAMP_COLUMNS,
    ],
  },
  dedupe: {
    food_portions: 'portion-identity',
    foods: 'food-identity',
    meals: 'create',
  },
  dropWhenParentReused: { food_food_portions: 'food_id' },
  forcedColumns: {
    food_portions: { source: 'custom' },
    foods: { is_favorite: false },
    meals: { is_archived: false, is_favorite: false },
  },
  foreignKeys: {
    food_food_portions: {
      food_id: 'foods',
      food_portion_id: 'food_portions',
    },
    food_portions: {
      owner_id: {
        polymorphic: {
          typeColumn: 'owner_type',
          typeToTable: { food: 'foods', meal: 'meals' },
        },
      },
    },
    meal_food_portions: {
      food_portion_id: 'food_portions',
      meal_id: 'meals',
    },
    meal_foods: {
      food_id: 'foods',
      meal_id: 'meals',
      portion_id: 'food_portions',
    },
    meal_subrecipes: {
      meal_id: 'meals',
      subrecipe_meal_id: 'meals',
    },
  },
  kind: 'meal',
  kindVersion: MEAL_SHARE_NESTED_VERSION,
  pruneUnreferenced: ['food_portions'],
  rootTable: 'meals',
  tables: [
    'foods',
    'food_portions',
    'meals',
    'food_food_portions',
    'meal_food_portions',
    'meal_foods',
    'meal_subrecipes',
  ],
};

export const FOOD_SHARE_SPEC: RootedShareKindSpec = {
  assetColumns: { foods: ['image_url'] },
  assetStore: 'food',
  columns: {
    food_food_portions: FOOD_FOOD_PORTION_COLUMNS,
    food_portions: FOOD_PORTION_COLUMNS,
    foods: FOOD_COLUMNS,
  },
  dedupe: {
    food_portions: 'portion-identity',
    foods: 'food-identity',
  },
  dropWhenParentReused: { food_food_portions: 'food_id' },
  forcedColumns: {
    food_portions: { source: 'custom' },
    foods: { is_favorite: false },
  },
  foreignKeys: {
    food_food_portions: {
      food_id: 'foods',
      food_portion_id: 'food_portions',
    },
    food_portions: {
      owner_id: {
        polymorphic: {
          typeColumn: 'owner_type',
          typeToTable: { food: 'foods' },
        },
      },
    },
  },
  kind: 'food',
  kindVersion: 1,
  pruneUnreferenced: ['food_portions'],
  rootTable: 'foods',
  tables: ['foods', 'food_portions', 'food_food_portions'],
};

export const NUTRITION_DAY_SHARE_SPEC: ShareKindSpec = {
  assetColumns: {},
  assetStore: 'food',
  columns: {
    food_food_portions: FOOD_FOOD_PORTION_COLUMNS,
    food_portions: FOOD_PORTION_COLUMNS,
    foods: FOOD_COLUMNS,
    nutrition_logs: [
      'food_id',
      'type',
      'amount',
      'portion_id',
      'entered_unit',
      'entered_amount',
      'logged_food_name',
      'logged_calories',
      'logged_protein',
      'logged_carbs',
      'logged_fat',
      'logged_fiber',
      'logged_micros_json',
      'logged_nutriscore',
      'logged_ecoscore',
      'logged_nova_group',
      'snapshot_basis',
      'group_id',
      'logged_meal_name',
      'date',
      'timezone',
      ...TIMESTAMP_COLUMNS,
    ],
  },
  dedupe: {
    food_portions: 'portion-identity',
    foods: 'food-identity',
    nutrition_logs: 'create',
  },
  dropWhenParentReused: { food_food_portions: 'food_id' },
  encrypt: { nutrition_logs: 'nutrition-log-snapshot' },
  forcedColumns: {
    food_portions: { source: 'custom' },
    foods: { is_favorite: false },
  },
  foreignKeys: {
    food_food_portions: {
      food_id: 'foods',
      food_portion_id: 'food_portions',
    },
    food_portions: {
      owner_id: {
        polymorphic: {
          typeColumn: 'owner_type',
          typeToTable: { food: 'foods' },
        },
      },
    },
    nutrition_logs: {
      food_id: 'foods',
      portion_id: 'food_portions',
    },
  },
  kind: 'nutritionDay',
  kindVersion: 1,
  pruneUnreferenced: ['food_portions'],
  regeneratedColumns: { nutrition_logs: ['group_id'] },
  replaceable: 'nutrition_logs',
  rootTable: null,
  tables: ['foods', 'food_portions', 'food_food_portions', 'nutrition_logs'],
};

export const WORKOUT_SHARE_SPEC: RootedShareKindSpec = {
  assetColumns: { exercises: ['image_url'] },
  assetStore: 'exercise',
  columns: {
    exercises: [
      'name',
      'description',
      'image_url',
      'muscle_group',
      'equipment_type',
      'mechanic_type',
      'source',
      'catalogue_origin_id',
      'load_multiplier',
      'order_index',
      'search_text',
      ...TIMESTAMP_COLUMNS,
    ],
    exercise_aliases: ['exercise_id', 'alias', ...TIMESTAMP_COLUMNS],
    exercise_muscles: ['exercise_id', 'muscle_id', 'role', ...TIMESTAMP_COLUMNS],
    muscles: ['name', 'muscle_group', 'display_name', ...TIMESTAMP_COLUMNS],
    schedules: ['template_id', 'day_of_week', 'reminder_time', ...TIMESTAMP_COLUMNS],
    workout_templates: [
      'name',
      'description',
      'workout_insights_type',
      'icon',
      'type',
      'week_days_json',
      'is_archived',
      ...TIMESTAMP_COLUMNS,
    ],
    workout_template_exercises: [
      'template_id',
      'exercise_id',
      'notes',
      'exercise_order',
      'group_id',
      'progression_json',
      ...TIMESTAMP_COLUMNS,
    ],
    workout_template_sets: [
      'template_exercise_id',
      'target_reps',
      'target_weight',
      'rest_time_after',
      'set_order',
      'set_type',
      ...TIMESTAMP_COLUMNS,
    ],
  },
  dedupe: { exercises: 'exercise-identity', muscles: 'muscle-identity' },
  dropWhenParentReused: { exercise_aliases: 'exercise_id', exercise_muscles: 'exercise_id' },
  forcedColumns: { exercises: { source: 'user' }, workout_templates: { is_archived: false } },
  foreignKeys: {
    exercise_aliases: { exercise_id: 'exercises' },
    exercise_muscles: { exercise_id: 'exercises', muscle_id: 'muscles' },
    schedules: { template_id: 'workout_templates' },
    workout_template_exercises: { template_id: 'workout_templates', exercise_id: 'exercises' },
    workout_template_sets: { template_exercise_id: 'workout_template_exercises' },
  },
  kind: 'workout',
  kindVersion: 1,
  prepareRecords: prepareWorkoutShareRecords,
  pruneUnreferenced: ['muscles'],
  regeneratedColumns: { workout_template_exercises: ['group_id'] },
  rootTable: 'workout_templates',
  tables: [
    'muscles',
    'exercises',
    'workout_templates',
    'schedules',
    'workout_template_exercises',
    'workout_template_sets',
    'exercise_muscles',
    'exercise_aliases',
  ],
};

export const WORKOUT_PLAN_SHARE_SPEC: RootedShareKindSpec = {
  ...WORKOUT_SHARE_SPEC,
  columns: {
    ...WORKOUT_SHARE_SPEC.columns,
    workout_plans: [
      'name',
      'description',
      'cycle_type',
      'icon',
      'difficulty',
      'is_archived',
      ...TIMESTAMP_COLUMNS,
    ],
    workout_plan_templates: [
      'plan_id',
      'template_id',
      'week_days_json',
      'position',
      ...TIMESTAMP_COLUMNS,
    ],
  },
  forcedColumns: { ...WORKOUT_SHARE_SPEC.forcedColumns, workout_plans: { is_archived: false } },
  foreignKeys: {
    ...WORKOUT_SHARE_SPEC.foreignKeys,
    workout_plan_templates: { plan_id: 'workout_plans', template_id: 'workout_templates' },
  },
  kind: 'workoutPlan',
  rootTable: 'workout_plans',
  tables: [
    'muscles',
    'exercises',
    'workout_templates',
    'workout_plans',
    'schedules',
    'workout_plan_templates',
    'workout_template_exercises',
    'workout_template_sets',
    'exercise_muscles',
    'exercise_aliases',
  ],
};

export const SHARE_KINDS: Readonly<Record<MusclogShareKind, ShareKindSpec>> = {
  food: FOOD_SHARE_SPEC,
  meal: MEAL_SHARE_SPEC,
  nutritionDay: NUTRITION_DAY_SHARE_SPEC,
  workout: WORKOUT_SHARE_SPEC,
  workoutPlan: WORKOUT_PLAN_SHARE_SPEC,
};

export function getShareKindSpec(kind: string): ShareKindSpec | undefined {
  return Object.hasOwn(SHARE_KINDS, kind) ? SHARE_KINDS[kind as MusclogShareKind] : undefined;
}
