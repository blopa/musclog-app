import type { PushedDocument, SyncResponse } from '../../../../utils/cloud/apiContract';
import { foodBucket, smallBucket } from '../../../../utils/cloud/documentKeys';
import type { SyncRow, SyncValue } from '../../../../utils/cloud/documentRows';
import type { AssistantScope } from '../../src/assistants/assistants';
import type { LinkedPhone } from './app';
import { connectAssistant, newCloudWithAssistants } from './assistants';

type Columns = Record<string, SyncValue>;

export const NOW = Date.UTC(2026, 0, 15, 12);
export const TODAY = '2026-01-15';

export const oats = {
  name: 'Oats',
  grams: 150,
  calories_kcal: 300,
  protein_g: 12,
  net_carbs_g: 20,
  fat_g: 6,
  fiber_g: 5,
};

export const lunch = (foods: unknown[] = [oats], day: string = TODAY) => ({
  foods,
  meal: 'lunch',
  day,
  time: '12:30',
});

export async function setUp(
  person: string,
  { scopes, advance = 0 }: { scopes?: AssistantScope[]; advance?: number } = {}
) {
  const cloud = newCloudWithAssistants();
  cloud.advance(advance);
  const phone = await cloud.linkPhone(person);
  await phone.sync();
  const claude = await connectAssistant(cloud, person, { scopes });

  return { cloud, phone, claude };
}

export const row = (id: string, columns: Columns = {}): SyncRow => ({
  id,
  updated_at: NOW,
  created_at: NOW,
  ...columns,
});

export const midnight = (day: string): number => Date.parse(`${day}T00:00:00+01:00`);

export const rowsOf = (reply: SyncResponse, kind: string, key: string, table: string): SyncRow[] =>
  reply.documents.find((document) => document.kind === kind && document.key === key)?.rows[table] ??
  [];

export const tableOf = (reply: SyncResponse, table: string): SyncRow[] =>
  reply.documents.flatMap(({ rows }) => rows[table] ?? []);

export const diary = (day: string, ...logs: SyncRow[]): PushedDocument => ({
  kind: 'diary_day',
  key: day,
  rows: { nutrition_logs: logs },
});

export const diaryLog = (id: string, columns: Columns = {}): SyncRow =>
  row(id, {
    food_id: 'some-food',
    type: 'lunch',
    amount: 100,
    logged_food_name: 'Rice',
    logged_calories: 130,
    logged_protein: 3,
    logged_carbs: 28,
    logged_fat: 1,
    logged_fiber: 1,
    snapshot_basis: 'per_100g',
    date: Date.parse(`${TODAY}T11:00:00Z`),
    timezone: '+01:00',
    ...columns,
  });

export const food = (id: string, columns: Columns = {}): SyncRow =>
  row(id, {
    name: 'Yogurt',
    calories: 60,
    protein: 10,
    carbs: 5,
    fat: 1,
    fiber: 1,
    ...columns,
  });

export function shelve(phone: LinkedPhone, foods: SyncRow[], links: SyncRow[] = []) {
  const buckets = [...new Set(foods.map(({ id }) => foodBucket(id)))];

  return phone.sync(
    buckets.map((key) => ({
      kind: 'food',
      key,
      rows: {
        foods: foods.filter(({ id }) => foodBucket(id) === key),
        food_food_portions: links.filter((link) => foodBucket(String(link.food_id)) === key),
      },
    }))
  );
}

export const bodyMonth = (
  month: string,
  { weighIns = [], fasted = [] }: { weighIns?: SyncRow[]; fasted?: SyncRow[] }
): PushedDocument => ({
  kind: 'body_month',
  key: month,
  rows: { user_metrics: weighIns, fasted_days: fasted },
});

export const weighIn = (id: string, day: string, value: number, columns: Columns = {}): SyncRow =>
  row(id, {
    type: 'weight',
    value,
    unit: 'kg',
    date: midnight(day),
    timezone: '+01:00',
    ...columns,
  });

export const settings = (values: Record<string, string>): PushedDocument => ({
  kind: 'profile',
  key: 'all',
  rows: {
    settings: Object.entries(values).map(([type, value]) =>
      row(`setting-${type}`, { type, value })
    ),
  },
});

export const goals = (nutritionGoals: SyncRow[], periods: SyncRow[] = []): PushedDocument => ({
  kind: 'goals',
  key: 'all',
  rows: { nutrition_goals: nutritionGoals, nutrition_target_periods: periods },
});

export const goal = (columns: Columns = {}): SyncRow =>
  row('goal', {
    total_calories: 2200,
    protein: 150,
    carbs: 230,
    fats: 70,
    fiber: 30,
    created_at: midnight('2026-01-01'),
    ...columns,
  });

export const customExercise = (id: string, name: string): PushedDocument => ({
  kind: 'exercise',
  key: smallBucket(id),
  rows: { exercises: [row(id, { name })] },
});

export interface WorkoutShape {
  log?: Columns;
  exercises?: { exerciseId: string; notes?: string; sets: Columns[] }[];
}

export function workout(id: string, day: string, shape: WorkoutShape = {}): PushedDocument {
  const startedAt = Date.parse(`${day}T17:00:00Z`);
  const { log = {}, exercises = [] } = shape;
  const logged = exercises.map((exercise, order) => ({
    ...exercise,
    id: `${id}-exercise-${order}`,
    order,
  }));

  return {
    kind: 'workout',
    key: id,
    rows: {
      workout_logs: [
        row(id, {
          workout_name: 'Upper body',
          started_at: startedAt,
          completed_at: startedAt + 65 * 60_000,
          timezone: '+01:00',
          total_volume: 1000,
          ...log,
        }),
      ],
      workout_log_exercises: logged.map((exercise) =>
        row(exercise.id, {
          workout_log_id: id,
          exercise_id: exercise.exerciseId,
          exercise_order: exercise.order,
          notes: exercise.notes ?? '',
        })
      ),
      workout_log_sets: logged.flatMap((exercise) =>
        exercise.sets.map((set, index) =>
          row(`${exercise.id}-set-${index}`, {
            log_exercise_id: exercise.id,
            set_order: exercise.order * 100 + index,
            set_type: 'working',
            completion_status: 'performed',
            weight: 100,
            reps: 5,
            rir_recorded: false,
            reps_in_reserve: 0,
            ...set,
          })
        )
      ),
    },
  };
}
