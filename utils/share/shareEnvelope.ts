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

export interface ShareAsset {
  mime: string;
  width: number;
  height: number;
  base64: string;
}

export interface ShareNutrients {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

export interface MealShareIngredient {
  name: string;
  amount: number;
  unit: 'g' | 'serving' | 'portion';
  portionName?: string;
  calories: number;
}

export interface NutritionDayShareEntry extends MealShareIngredient {
  mealType: 'breakfast' | 'dinner' | 'lunch' | 'other' | 'snack';
}

export interface NutritionDayShareSummary {
  dayKey: string;
  totals: ShareNutrients;
  entries: NutritionDayShareEntry[];
  timesUnknown?: boolean;
}

export interface MealShareSummary {
  name: string;
  description?: string;
  nutritionBasis: 'per_recipe' | 'per_serving' | 'per_gram';
  recipeServingsCount?: number;
  servingGrams?: number;
  preparedWeightGrams?: number;
  totals: ShareNutrients;
  hasImage: boolean;
  ingredients: MealShareIngredient[];
}

export interface FoodSharePortion {
  name: string;
  gramWeight?: number;
  isDefault: boolean;
}

export interface FoodShareSummary {
  name: string;
  brand?: string;
  description?: string;
  nutritionBasis: 'per_100g' | 'per_serving';
  nutrients: ShareNutrients;
  hasImage: boolean;
  portions: FoodSharePortion[];
}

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

export interface WorkoutShareSummary {
  name: string;
  description?: string;
  workouts: { name: string; exerciseCount: number }[];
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function malformed(message: string): never {
  throw new MusclogShareError('malformed', message);
}

/**
 * An absent optional field arrives as an explicit `null`, not as a missing key: WatermelonDB reads
 * an unset optional column back as `null` (never `undefined`, whatever the model's `?:` typing
 * says), and `JSON.stringify` keeps that null. Every optional field here is therefore read through
 * this, which also DELETES the key — so the object handed back really matches the declared
 * `?: number` / `?: string` types instead of smuggling nulls past the `as` cast at the end.
 *
 * Builders should not emit those nulls in the first place (`buildMealShareEnvelope` does not), but
 * v2.11.0 shipped one that did, and its share payloads failed the whole meal-share receive with a
 * "sent by a newer version of Musclog" error. Reading null as absent is what lets a phone on this
 * build receive from a phone still on that one, so keep it even once no such sender is left.
 */
function readOptional(container: Record<string, unknown>, key: string): unknown {
  if (container[key] === null) {
    delete container[key];
  }

  return container[key];
}

function validateNutrients(value: unknown, label: string): void {
  if (!isRecord(value)) {
    malformed(`${label} summary is missing its macros`);
  }

  for (const key of ['calories', 'protein', 'carbs', 'fat', 'fiber']) {
    if (!isFiniteNumber(value[key])) {
      malformed(`${label} share summary has an invalid ${key}`);
    }
  }
}

function isValidIngredient(ingredient: unknown): ingredient is MealShareIngredient {
  return (
    isRecord(ingredient) &&
    typeof ingredient.name === 'string' &&
    isFiniteNumber(ingredient.amount) &&
    ['g', 'serving', 'portion'].includes(String(ingredient.unit)) &&
    (readOptional(ingredient, 'portionName') === undefined ||
      typeof ingredient.portionName === 'string') &&
    isFiniteNumber(ingredient.calories)
  );
}

function validateMealSummary(value: unknown): asserts value is MealShareSummary {
  if (!isRecord(value)) {
    malformed('Share summary is missing');
  }

  if (
    typeof value.name !== 'string' ||
    (readOptional(value, 'description') !== undefined && typeof value.description !== 'string') ||
    !['per_recipe', 'per_serving', 'per_gram'].includes(String(value.nutritionBasis)) ||
    typeof value.hasImage !== 'boolean' ||
    !Array.isArray(value.ingredients) ||
    value.ingredients.length === 0
  ) {
    malformed('Meal share summary has an invalid shape');
  }

  for (const key of ['recipeServingsCount', 'servingGrams', 'preparedWeightGrams']) {
    if (readOptional(value, key) !== undefined && !isFiniteNumber(value[key])) {
      malformed(`Meal share summary has an invalid ${key}`);
    }
  }

  validateNutrients(value.totals, 'Meal');

  for (const ingredient of value.ingredients) {
    if (!isValidIngredient(ingredient)) {
      malformed('Meal share summary has an invalid ingredient');
    }
  }
}

function validateNutritionDaySummary(value: unknown): asserts value is NutritionDayShareSummary {
  if (!isRecord(value)) {
    malformed('Share summary is missing');
  }

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(String(value.dayKey)) ||
    !Array.isArray(value.entries) ||
    value.entries.length === 0 ||
    (readOptional(value, 'timesUnknown') !== undefined && typeof value.timesUnknown !== 'boolean')
  ) {
    malformed('Day share summary has an invalid shape');
  }

  validateNutrients(value.totals, 'Day');

  for (const entry of value.entries) {
    if (
      !isValidIngredient(entry) ||
      !['breakfast', 'lunch', 'dinner', 'snack', 'other'].includes(
        String((entry as NutritionDayShareEntry).mealType)
      )
    ) {
      malformed('Day share summary has an invalid entry');
    }
  }
}

function validateFoodSummary(value: unknown): asserts value is FoodShareSummary {
  if (!isRecord(value)) {
    malformed('Share summary is missing');
  }

  if (
    typeof value.name !== 'string' ||
    (readOptional(value, 'brand') !== undefined && typeof value.brand !== 'string') ||
    (readOptional(value, 'description') !== undefined && typeof value.description !== 'string') ||
    !['per_100g', 'per_serving'].includes(String(value.nutritionBasis)) ||
    typeof value.hasImage !== 'boolean' ||
    !Array.isArray(value.portions)
  ) {
    malformed('Food share summary has an invalid shape');
  }

  validateNutrients(value.nutrients, 'Food');

  for (const portion of value.portions) {
    if (
      !isRecord(portion) ||
      typeof portion.name !== 'string' ||
      typeof portion.isDefault !== 'boolean' ||
      (readOptional(portion, 'gramWeight') !== undefined && !isFiniteNumber(portion.gramWeight))
    ) {
      malformed('Food share summary has an invalid portion');
    }
  }
}

function validateWorkoutShare(parsed: Record<string, unknown>, spec: RootedShareKindSpec): void {
  const summary = parsed.summary;
  if (
    !isRecord(summary) ||
    typeof summary.name !== 'string' ||
    (readOptional(summary, 'description') !== undefined &&
      typeof summary.description !== 'string') ||
    !Array.isArray(summary.workouts) ||
    !summary.workouts.every(
      (workout: unknown) =>
        isRecord(workout) &&
        typeof workout.name === 'string' &&
        isFiniteNumber(workout.exerciseCount) &&
        Number.isInteger(workout.exerciseCount) &&
        workout.exerciseCount >= 0
    )
  ) {
    malformed('Workout share summary has an invalid shape');
  }

  const records = parsed.records as Record<string, ShareRow[]>;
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
    (spec.kind === 'workoutPlan' &&
      (memberTemplates.size !== templates.size || memberships.length !== templates.size))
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

const KIND_VALIDATORS: Record<MusclogShareKind, (parsed: Record<string, unknown>) => void> = {
  food: (parsed) => validateFoodSummary(parsed.summary),
  meal: (parsed) => {
    const mealFoods = (parsed.records as Record<string, unknown>).meal_foods;
    if (!Array.isArray(mealFoods) || mealFoods.length === 0) {
      malformed('Meal share has no ingredients');
    }

    validateMealSummary(parsed.summary);
  },
  nutritionDay: (parsed) => {
    const logs = (parsed.records as Record<string, unknown>).nutrition_logs;
    if (!Array.isArray(logs) || logs.length === 0) {
      malformed('Day share has no entries');
    }

    validateNutritionDaySummary(parsed.summary);
  },
  workout: (parsed) => validateWorkoutShare(parsed, WORKOUT_SHARE_SPEC),
  workoutPlan: (parsed) => validateWorkoutShare(parsed, WORKOUT_PLAN_SHARE_SPEC),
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
  for (const asset of Object.values(value)) {
    if (
      !isRecord(asset) ||
      typeof asset.mime !== 'string' ||
      !isFiniteNumber(asset.width) ||
      !isFiniteNumber(asset.height) ||
      typeof asset.base64 !== 'string'
    ) {
      malformed('Share asset has an invalid shape');
    }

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
    throw new MusclogShareError('unsupported-kind', 'Share kind is from a newer app');
  }

  if (
    typeof parsed.createdAtMs !== 'number' ||
    !Number.isFinite(parsed.createdAtMs) ||
    !isRecord(parsed.records)
  ) {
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

  let rowCount = 0;
  for (const [table, rows] of Object.entries(parsed.records)) {
    if (!spec.tables.includes(table) || !Array.isArray(rows)) {
      malformed(`Share records contain an unsupported table: ${table}`);
    }

    const ids = new Set<string>();
    for (const row of rows) {
      if (!isRecord(row) || typeof row.id !== 'string' || !row.id || ids.has(row.id)) {
        malformed(`Share records contain an invalid ${table} row`);
      }

      ids.add(row.id);
      rowCount++;
      if (rowCount > MAX_SHARE_ROWS) {
        throw new MusclogShareError('too-large', 'Share contains more than 2000 rows');
      }
    }
  }

  if (spec.rootTable !== null) {
    const roots = parsed.records[spec.rootTable];
    if (!Array.isArray(roots) || roots.filter((row) => row.id === parsed.rootId).length !== 1) {
      malformed('Share root row is missing or duplicated');
    }
  }

  validateAssets(readOptional(parsed, 'assets'));
  KIND_VALIDATORS[spec.kind](parsed);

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
