import { z } from 'zod';

import { isRecord } from '@/utils/isRecord';
import { checkRows } from '@/utils/rows/checkRows';

import {
  getShareKindSpec,
  type MusclogShareKind,
  type RootedShareKindSpec,
  WORKOUT_PLAN_SHARE_SPEC,
  WORKOUT_SHARE_SPEC,
} from './shareKinds';

export const MUSCLOG_SHARE_ENVELOPE_VERSION = 1;
export const SHARE_ASSET_REF_PREFIX = 'share-asset:';

const MAX_SHARE_ROWS = 2_000;
export const MAX_SHARE_ASSET_BYTES = 4 * 1024 * 1024;

export type ShareRow = Record<string, unknown>;

// v2.11.0 phones send an explicit null for an unset optional field.
function deleteNulls(record: Record<string, unknown>, keys: string[]): void {
  for (const key of keys) {
    if (record[key] === null) {
      delete record[key];
    }
  }
}

function tolerantObject<Shape extends z.ZodRawShape>(
  shape: Shape
): z.ZodType<z.infer<z.ZodObject<Shape>>> {
  const optionalKeys = Object.keys(shape).filter((key) => shape[key] instanceof z.ZodOptional);

  return z.preprocess((value) => {
    if (isRecord(value)) {
      deleteNulls(value, optionalKeys);
    }

    return value;
  }, z.looseObject(shape));
}

const assetSchema = tolerantObject({
  mime: z.string(),
  width: z.number(),
  height: z.number(),
  base64: z.string(),
});

const nutrientsSchema = tolerantObject({
  calories: z.number(),
  protein: z.number(),
  carbs: z.number(),
  fat: z.number(),
  fiber: z.number(),
});

const ingredientShape = {
  name: z.string(),
  amount: z.number(),
  unit: z.enum(['g', 'serving', 'portion']),
  portionName: z.string().optional(),
  calories: z.number(),
};

const ingredientSchema = tolerantObject(ingredientShape);

const nutritionDayEntrySchema = tolerantObject({
  ...ingredientShape,
  mealType: z.enum(['breakfast', 'dinner', 'lunch', 'other', 'snack']),
});

const nutritionDaySummarySchema = tolerantObject({
  dayKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  totals: nutrientsSchema,
  entries: z.array(nutritionDayEntrySchema).min(1),
  timesUnknown: z.boolean().optional(),
  dayStartMinutes: z.number().optional(),
});

const mealSummarySchema = tolerantObject({
  name: z.string(),
  description: z.string().optional(),
  nutritionBasis: z.enum(['per_recipe', 'per_serving', 'per_gram']),
  recipeServingsCount: z.number().optional(),
  servingGrams: z.number().optional(),
  preparedWeightGrams: z.number().optional(),
  totals: nutrientsSchema,
  hasImage: z.boolean(),
  ingredients: z.array(ingredientSchema).min(1),
});

const foodPortionSchema = tolerantObject({
  name: z.string(),
  gramWeight: z.number().optional(),
  isDefault: z.boolean(),
});

const foodSummarySchema = tolerantObject({
  name: z.string(),
  brand: z.string().optional(),
  description: z.string().optional(),
  nutritionBasis: z.enum(['per_100g', 'per_serving']),
  nutrients: nutrientsSchema,
  hasImage: z.boolean(),
  portions: z.array(foodPortionSchema),
});

const workoutSummarySchema = tolerantObject({
  name: z.string(),
  description: z.string().optional(),
  workouts: z.array(
    tolerantObject({
      name: z.string(),
      exerciseCount: z.number().nonnegative().refine(Number.isInteger),
    })
  ),
});

export type ShareAsset = z.infer<typeof assetSchema>;
export type ShareNutrients = z.infer<typeof nutrientsSchema>;
export type MealShareIngredient = z.infer<typeof ingredientSchema>;
export type NutritionDayShareEntry = z.infer<typeof nutritionDayEntrySchema>;
export type NutritionDayShareSummary = z.infer<typeof nutritionDaySummarySchema>;
export type MealShareSummary = z.infer<typeof mealSummarySchema>;
export type FoodSharePortion = z.infer<typeof foodPortionSchema>;
export type FoodShareSummary = z.infer<typeof foodSummarySchema>;
export type WorkoutShareSummary = z.infer<typeof workoutSummarySchema>;

interface ShareEnvelopeBase {
  /** Never add `_exportVersion` here: old builds would treat the payload as a restorable dump. */
  _musclogShare: number;
  kind: MusclogShareKind;
  kindVersion: number;
  createdAtMs: number;
  records: Record<string, ShareRow[]>;
  assets?: Record<string, ShareAsset>;
}

interface RootedShareEnvelope extends ShareEnvelopeBase {
  rootTable: string;
  rootId: string;
}

export interface MealShareEnvelope extends RootedShareEnvelope {
  kind: 'meal';
  summary: MealShareSummary;
}

export interface FoodShareEnvelope extends RootedShareEnvelope {
  kind: 'food';
  summary: FoodShareSummary;
}

export interface NutritionDayShareEnvelope extends ShareEnvelopeBase {
  kind: 'nutritionDay';
  summary: NutritionDayShareSummary;
}

export interface WorkoutShareEnvelope extends RootedShareEnvelope {
  kind: 'workout' | 'workoutPlan';
  summary: WorkoutShareSummary;
}

export type MusclogShareEnvelope =
  FoodShareEnvelope | MealShareEnvelope | NutritionDayShareEnvelope | WorkoutShareEnvelope;

export type MusclogShareErrorCode =
  | 'not-a-share'
  | 'unsupported-envelope'
  | 'unsupported-kind'
  | 'unsupported-kind-version'
  | 'malformed'
  | 'too-large'
  | 'no-ingredients';

export class MusclogShareError extends Error {
  constructor(
    readonly code: MusclogShareErrorCode,
    message: string
  ) {
    super(message);
    this.name = 'MusclogShareError';
  }
}

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function malformed(message: string): never {
  throw new MusclogShareError('malformed', message);
}

function checkShape<T>(schema: z.ZodType<T>, value: unknown, label: string): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    const path = result.error.issues[0]?.path.join('.');
    malformed(`${label} has an invalid ${path || 'shape'}`);
  }

  return result.data;
}

function validateWorkoutShare(
  parsed: Record<string, unknown>,
  records: Record<string, ShareRow[]>,
  spec: RootedShareKindSpec
): void {
  const summary = checkShape(workoutSummarySchema, parsed.summary, 'Workout share summary');

  const ids = new Map(
    Object.entries(records).map(([table, rows]) => [table, new Set(rows.map((row) => row.id))])
  );
  if (ids.get(spec.rootTable)?.size !== 1) {
    malformed('Workout share must have exactly one root');
  }

  for (const [table, rows] of Object.entries(records)) {
    for (const row of rows) {
      if (row.deleted_at != null || row._status === 'deleted') {
        malformed('Workout share contains a deleted row');
      }

      for (const [column, target] of Object.entries(spec.foreignKeys[table] ?? {})) {
        const value = row[column];
        if (
          typeof target !== 'string' ||
          typeof value !== 'string' ||
          !ids.get(target)?.has(value)
        ) {
          malformed(`Workout share contains an invalid ${table}.${column} reference`);
        }
      }
    }
  }

  const templates = ids.get('workout_templates') ?? new Set();
  const memberships = records.workout_plan_templates ?? [];
  const memberTemplates = new Set(memberships.map((row) => row.template_id));
  if (
    summary.workouts.length !== templates.size ||
    (spec.kind === 'workoutPlan' && memberTemplates.size !== templates.size)
  ) {
    malformed('Workout share has inconsistent workout membership');
  }

  const referencedExercises = new Set(
    (records.workout_template_exercises ?? []).map((row) => row.exercise_id)
  );
  if (referencedExercises.size !== (ids.get('exercises')?.size ?? 0)) {
    malformed('Workout share contains an unreferenced exercise');
  }
}

const KIND_VALIDATORS: Record<
  MusclogShareKind,
  (parsed: Record<string, unknown>, records: Record<string, ShareRow[]>) => void
> = {
  food: (parsed) => {
    checkShape(foodSummarySchema, parsed.summary, 'Food share summary');
  },
  meal: (parsed, records) => {
    if (!records.meal_foods?.length) {
      malformed('Meal share has no ingredients');
    }

    checkShape(mealSummarySchema, parsed.summary, 'Meal share summary');
  },
  nutritionDay: (parsed, records) => {
    if (!records.nutrition_logs?.length) {
      malformed('Day share has no entries');
    }

    checkShape(nutritionDaySummarySchema, parsed.summary, 'Day share summary');
  },
  workout: (parsed, records) => validateWorkoutShare(parsed, records, WORKOUT_SHARE_SPEC),
  workoutPlan: (parsed, records) => validateWorkoutShare(parsed, records, WORKOUT_PLAN_SHARE_SPEC),
};

export function decodedBase64Bytes(base64: string): number {
  const compact = base64.replace(/\s/g, '');
  if (!compact || compact.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(compact)) {
    malformed('Share asset contains invalid base64');
  }

  let padding = 0;
  if (compact.endsWith('==')) {
    padding = 2;
  } else if (compact.endsWith('=')) {
    padding = 1;
  }

  return (compact.length / 4) * 3 - padding;
}

function validateAssets(value: unknown): asserts value is Record<string, ShareAsset> | undefined {
  if (value === undefined) {
    return;
  }

  if (!isRecord(value)) {
    malformed('Share assets must be an object');
  }

  let totalBytes = 0;
  for (const rawAsset of Object.values(value)) {
    const asset = checkShape(assetSchema, rawAsset, 'Share asset');

    totalBytes += decodedBase64Bytes(asset.base64);
    if (totalBytes > MAX_SHARE_ASSET_BYTES) {
      throw new MusclogShareError('too-large', 'Share assets exceed the 4 MB limit');
    }
  }
}

export function validateShareEnvelope(parsed: unknown): MusclogShareEnvelope {
  if (!isRecord(parsed)) {
    throw new MusclogShareError('not-a-share', 'Payload is not a Musclog share envelope');
  }

  if (!Number.isInteger(parsed._musclogShare) || Number(parsed._musclogShare) < 1) {
    throw new MusclogShareError('not-a-share', 'Payload is not a Musclog share envelope');
  }

  if (Number(parsed._musclogShare) > MUSCLOG_SHARE_ENVELOPE_VERSION) {
    throw new MusclogShareError('unsupported-envelope', 'Share envelope is from a newer app');
  }

  if (Object.hasOwn(parsed, '_exportVersion')) {
    malformed('A share envelope cannot also be a database export');
  }

  if (typeof parsed.kind !== 'string') {
    malformed('Share kind is missing');
  }

  const spec = getShareKindSpec(parsed.kind);
  if (!spec) {
    throw new MusclogShareError('unsupported-kind', 'Share kind is not supported');
  }

  if (!Number.isInteger(parsed.kindVersion) || Number(parsed.kindVersion) < 1) {
    malformed('Share kind version is invalid');
  }

  if (Number(parsed.kindVersion) > spec.kindVersion) {
    throw new MusclogShareError('unsupported-kind-version', 'Share kind is from a newer app');
  }

  if (!isFiniteNumber(parsed.createdAtMs) || !isRecord(parsed.records)) {
    malformed('Share envelope metadata is invalid');
  }

  if (spec.rootTable === null) {
    if (parsed.rootTable !== undefined || parsed.rootId !== undefined) {
      malformed(`A ${spec.kind} share has no root row`);
    }
  } else if (
    parsed.rootTable !== spec.rootTable ||
    typeof parsed.rootId !== 'string' ||
    !parsed.rootId
  ) {
    malformed('Share envelope metadata is invalid');
  }

  const records: Record<string, ShareRow[]> = {};
  let rowCount = 0;
  for (const [table, rawRows] of Object.entries(parsed.records)) {
    if (!spec.tables.includes(table) || !Array.isArray(rawRows)) {
      malformed('Share records contain an unsupported table');
    }

    const rows: ShareRow[] = [];
    const ids = new Set<string>();
    for (const row of rawRows) {
      if (!isRecord(row) || typeof row.id !== 'string' || !row.id || ids.has(row.id)) {
        malformed(`Share records contain an invalid ${table} row`);
      }

      ids.add(row.id);
      rows.push(row);
      rowCount++;
      if (rowCount > MAX_SHARE_ROWS) {
        throw new MusclogShareError('too-large', 'Share contains more than 2000 rows');
      }
    }

    records[table] = rows;
  }

  const { tablesAtFault } = checkRows(
    Object.entries(records).flatMap(([table, rows]) => rows.map((row) => ({ table, row }))),
    { source: 'share', mends: false }
  );

  if (tablesAtFault.length > 0) {
    malformed(`Share records contain a value that cannot be right in ${tablesAtFault.join(', ')}`);
  }

  if (spec.rootTable !== null) {
    const roots = records[spec.rootTable];
    if (!roots || roots.filter((row) => row.id === parsed.rootId).length !== 1) {
      malformed('Share root row is missing or duplicated');
    }
  }

  deleteNulls(parsed, ['assets']);
  validateAssets(parsed.assets);
  KIND_VALIDATORS[spec.kind](parsed, records);

  return parsed as unknown as MusclogShareEnvelope;
}

export function parseShareEnvelope(json: string): MusclogShareEnvelope {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new MusclogShareError('malformed', 'Share payload is not valid JSON');
  }

  return validateShareEnvelope(parsed);
}
