import { parseTimezoneOffsetMinutes } from '@/utils/timezoneOffset';

import {
  dayAtOffset,
  type DocumentPlace,
  foodBucket,
  monthOfDay,
  ONLY_KEY,
  smallBucket,
  yearOfDay,
} from './documentKeys';
import type { SyncRow } from './documentRows';

export const REFERENCED_TABLES = ['foods', 'food_portions', 'muscles'] as const;
export type ReferencedTable = (typeof REFERENCED_TABLES)[number];

export interface SyncedTable {
  place: (row: SyncRow, parent: SyncRow | undefined) => DocumentPlace | undefined;
  parent?: { table: string; column: string };
  references?: Readonly<Record<string, ReferencedTable>>;
  jsonColumns?: readonly string[];
  phoneOnly?: readonly string[];
  mayHoldPictures?: readonly string[];
  canBeDestroyed?: boolean;
  newestBy?: string;
  heldBy?: { table: string; column: string };
  oneDocumentPerRow?: boolean;
  oneLivePer?: { column: string; also?: string };
  wireId?: 'currentUser' | 'byType';
}

export type TableRule =
  { syncs: SyncedTable } | { stays: 'cycle' | 'onePhone' | 'sameOnEveryPhone' | 'syncBookkeeping' };

const LAST_DATE_MS = Date.UTC(9999, 0);

const text = (row: SyncRow, column: string): string => String(row[column] ?? '');

function dayOf(row: SyncRow, column: string): string {
  const offset = parseTimezoneOffsetMinutes(text(row, 'timezone')) ?? 0;
  const instant = Number(row[column] ?? row.updated_at);
  return Math.abs(instant) < LAST_DATE_MS ? dayAtOffset(instant, offset) : '';
}

const profile = (): DocumentPlace => ({ kind: 'profile', key: ONLY_KEY });
const goals = (): DocumentPlace => ({ kind: 'goals', key: ONLY_KEY });
const food = (id: string): DocumentPlace => ({ kind: 'food', key: foodBucket(id) });
const meal = (id: string): DocumentPlace => ({ kind: 'meal', key: id });
const exercise = (id: string): DocumentPlace => ({ kind: 'exercise', key: smallBucket(id) });
const kitchen = (id: string): DocumentPlace => ({ kind: 'kitchen', key: smallBucket(id) });
const template = (id: string): DocumentPlace => ({ kind: 'template', key: id });
const plan = (id: string): DocumentPlace => ({ kind: 'plan', key: id });
const workout = (id: string): DocumentPlace => ({ kind: 'workout', key: id });
const bodyMonth = (row: SyncRow, column: string): DocumentPlace => ({
  kind: 'body_month',
  key: monthOfDay(dayOf(row, column)),
});
const reviewYear = (row: SyncRow, column: string): DocumentPlace => ({
  kind: 'review_year',
  key: yearOfDay(dayOf(row, column)),
});

const by =
  (place: (id: string) => DocumentPlace, column: string): SyncedTable['place'] =>
  (row) =>
    place(text(row, column));

function portionPlace(row: SyncRow): DocumentPlace {
  if (row.owner_type === 'food' && row.owner_id != null) {
    return food(text(row, 'owner_id'));
  }

  return row.owner_type === 'meal' && row.owner_id != null
    ? meal(text(row, 'owner_id'))
    : { kind: 'food', key: ONLY_KEY };
}

const HEALTH_LINK = ['external_id'] as const;

export const TABLE_RULES = {
  users: {
    syncs: {
      place: profile,
      phoneOnly: ['sync_id', 'external_account_id', 'external_account_provider'],
      wireId: 'currentUser',
    },
  },
  settings: { syncs: { place: profile, mayHoldPictures: ['value'], wireId: 'byType' } },
  supplements: { syncs: { place: profile } },
  gyms: { syncs: { place: profile } },
  ai_custom_prompts: { syncs: { place: profile } },

  nutrition_goals: { syncs: { place: goals } },
  nutrition_target_periods: {
    syncs: { place: goals, heldBy: { table: 'nutrition_goals', column: 'nutrition_goal_id' } },
  },
  exercise_goals: { syncs: { place: goals } },

  foods: { syncs: { place: by(food, 'id') } },
  food_portions: { syncs: { place: portionPlace, references: { owner_id: 'foods' } } },
  food_food_portions: {
    syncs: {
      parent: { table: 'foods', column: 'food_id' },
      place: by(food, 'food_id'),
      references: { food_id: 'foods', food_portion_id: 'food_portions' },
      oneLivePer: { column: 'food_id', also: 'food_portion_id' },
    },
  },
  food_aliases: {
    syncs: {
      place: (row) =>
        row.meal_id == null ? food(text(row, 'food_id')) : meal(text(row, 'meal_id')),
      references: { food_id: 'foods' },
      oneLivePer: { column: 'alias' },
    },
  },

  meals: { syncs: { place: by(meal, 'id'), oneDocumentPerRow: true } },
  meal_foods: {
    syncs: {
      place: by(meal, 'meal_id'),
      references: { food_id: 'foods', portion_id: 'food_portions' },
      heldBy: { table: 'meals', column: 'meal_id' },
    },
  },
  meal_food_portions: {
    syncs: {
      place: by(meal, 'meal_id'),
      references: { food_portion_id: 'food_portions' },
      heldBy: { table: 'meals', column: 'meal_id' },
    },
  },
  meal_subrecipes: {
    syncs: { place: by(meal, 'meal_id'), heldBy: { table: 'meals', column: 'meal_id' } },
  },

  exercises: { syncs: { place: by(exercise, 'id'), phoneOnly: ['search_text'] } },
  exercise_muscles: {
    syncs: {
      parent: { table: 'exercises', column: 'exercise_id' },
      place: by(exercise, 'exercise_id'),
      references: { muscle_id: 'muscles' },
    },
  },
  exercise_aliases: { syncs: { place: by(exercise, 'exercise_id') } },
  exercise_restrictions: {
    syncs: { place: by(exercise, 'exercise_id'), oneLivePer: { column: 'exercise_id' } },
  },
  exercise_user_settings: {
    syncs: { place: by(exercise, 'exercise_id'), oneLivePer: { column: 'exercise_id' } },
  },

  workout_templates: { syncs: { place: by(template, 'id'), oneDocumentPerRow: true } },
  workout_template_exercises: {
    syncs: {
      place: by(template, 'template_id'),
      heldBy: { table: 'workout_templates', column: 'template_id' },
    },
  },
  workout_template_sets: {
    syncs: {
      parent: { table: 'workout_template_exercises', column: 'template_exercise_id' },
      place: (_, parent) => parent && template(text(parent, 'template_id')),
      heldBy: { table: 'workout_template_exercises', column: 'template_exercise_id' },
    },
  },
  schedules: {
    syncs: {
      place: by(template, 'template_id'),
      heldBy: { table: 'workout_templates', column: 'template_id' },
    },
  },
  workout_plans: { syncs: { place: by(plan, 'id'), oneDocumentPerRow: true } },
  workout_plan_templates: {
    syncs: { place: by(plan, 'plan_id'), heldBy: { table: 'workout_plans', column: 'plan_id' } },
  },

  nutrition_logs: {
    syncs: {
      place: (row) => ({ kind: 'diary_day', key: dayOf(row, 'date') }),
      references: { food_id: 'foods', portion_id: 'food_portions' },
      phoneOnly: HEALTH_LINK,
      newestBy: 'date',
    },
  },

  workout_logs: {
    syncs: {
      place: by(workout, 'id'),
      phoneOnly: HEALTH_LINK,
      newestBy: 'started_at',
      oneDocumentPerRow: true,
    },
  },
  workout_log_exercises: {
    syncs: {
      place: by(workout, 'workout_log_id'),
      newestBy: 'created_at',
      heldBy: { table: 'workout_logs', column: 'workout_log_id' },
    },
  },
  workout_log_sets: {
    syncs: {
      parent: { table: 'workout_log_exercises', column: 'log_exercise_id' },
      place: (_, parent) => parent && workout(text(parent, 'workout_log_id')),
      newestBy: 'created_at',
      heldBy: { table: 'workout_log_exercises', column: 'log_exercise_id' },
    },
  },

  user_metrics: {
    syncs: { place: (row) => bodyMonth(row, 'date'), phoneOnly: HEALTH_LINK, newestBy: 'date' },
  },
  user_metrics_notes: {
    syncs: {
      parent: { table: 'user_metrics', column: 'user_metric_id' },
      place: (_, parent) => parent && bodyMonth(parent, 'date'),
      heldBy: { table: 'user_metrics', column: 'user_metric_id' },
    },
  },
  scale_readings: { syncs: { place: (row) => bodyMonth(row, 'measured_at') } },
  fasted_days: { syncs: { place: (row) => bodyMonth(row, 'date') } },

  weekly_reviews: { syncs: { place: (row) => reviewYear(row, 'period_end') } },
  nutrition_checkins: { syncs: { place: (row) => reviewYear(row, 'checkin_date') } },

  saved_for_later_groups: { syncs: { place: by(kitchen, 'id') } },
  saved_for_later_items: {
    syncs: {
      place: by(kitchen, 'group_id'),
      references: { food_id: 'foods', portion_id: 'food_portions' },
      heldBy: { table: 'saved_for_later_groups', column: 'group_id' },
    },
  },
  meal_prep_records: {
    syncs: { place: by(kitchen, 'id'), jsonColumns: ['payload'], canBeDestroyed: true },
  },

  notes: {
    syncs: {
      place: (row) => ({ kind: 'notes_month', key: monthOfDay(dayOf(row, 'created_at')) }),
      newestBy: 'created_at',
    },
  },
  chat_messages: {
    syncs: {
      place: (row) => ({ kind: 'chat_day', key: dayOf(row, 'created_at') }),
      jsonColumns: ['payload_json'],
      mayHoldPictures: ['payload_json'],
      newestBy: 'created_at',
    },
  },

  menstrual_cycles: { stays: 'cycle' },
  period_logs: { stays: 'cycle' },
  cycle_periods: { stays: 'cycle' },
  cycle_day_logs: { stays: 'cycle' },
  cycle_contexts: { stays: 'cycle' },

  ble_devices: { stays: 'onePhone' },
  nutrition_health_ownership: { stays: 'onePhone' },
  debug_dump: { stays: 'onePhone' },

  muscles: { stays: 'sameOnEveryPhone' },
  cloud_rows: { stays: 'syncBookkeeping' },
} as const satisfies Record<string, TableRule>;

type Rules = typeof TABLE_RULES;
export type SyncedTableName = {
  [Name in keyof Rules]: Rules[Name] extends { syncs: SyncedTable } ? Name : never;
}[keyof Rules];

export const SYNCED_TABLES = new Map<SyncedTableName, SyncedTable>(
  Object.entries<TableRule>(TABLE_RULES).flatMap(([name, rule]) =>
    'syncs' in rule ? [[name as SyncedTableName, rule.syncs] as const] : []
  )
);

export function syncedTable(name: string): SyncedTable | undefined {
  return SYNCED_TABLES.get(name as SyncedTableName);
}

export const CYCLE_METRIC_TYPES: readonly string[] = [
  'period_flow',
  'period_symptoms',
  'basal_body_temp',
];

export const STEPS_METRIC_TYPE = 'daily_steps';

export const COUNTED_BY_THE_PHONE: readonly string[] = [
  'total_calories_burned',
  'active_calories_burned',
  'basal_metabolic_rate',
];
