import { type Model, Q } from '@nozbe/watermelondb';

import { commitPrepared } from '@/database/commitPrepared';
import { database } from '@/database/database-instance';
import { dayRangeClauses } from '@/database/dayKeyQuery';
import {
  encryptNutritionLogSnapshot,
  readPlainNutritionLogSnapshotRow,
} from '@/database/encryptionHelpers';
import type Exercise from '@/database/models/Exercise';
import Food from '@/database/models/Food';
import FoodPortion from '@/database/models/FoodPortion';
import type Muscle from '@/database/models/Muscle';
import { prepareLocalCreateFromRaw } from '@/database/prepareLocalCreateFromRaw';
import { prepareSoftDelete } from '@/database/prepareSoftDelete';
import { fetchByIds } from '@/database/queryByIds';
import { dayKeyRange, utcNormalizedDayKey } from '@/utils/calendarDate';
import { exerciseSlugFromId } from '@/utils/exerciseImage';
import {
  deleteExerciseImage,
  deleteFoodImage,
  deleteMealImage,
  saveBase64ExerciseImage,
  saveBase64ImageToFile,
  saveBase64MealImage,
} from '@/utils/file';
import {
  type FoodShareEnvelope,
  type MealShareEnvelope,
  type MusclogShareEnvelope,
  type NutritionDayShareEnvelope,
  type ShareRow,
  type WorkoutShareEnvelope,
} from '@/utils/share/shareEnvelope';
import {
  planShareImport,
  type ReusedShareRow,
  type ShareImportResolutions,
} from '@/utils/share/shareImportPlan';
import {
  getShareKindSpec,
  type ShareAssetStore,
  type ShareDedupeStrategy,
  type ShareEncryptStrategy,
  type ShareKindSpec,
} from '@/utils/share/shareKinds';

const MACRO_COLUMNS = ['calories', 'protein', 'carbs', 'fat', 'fiber'] as const;
const IDENTITY_EPSILON = 1e-6;
const QUERY_VALUE_BATCH_SIZE = 500;

const ASSET_STORES: Record<
  ShareAssetStore,
  { save: (base64: string) => Promise<string>; remove: (uri: string) => Promise<void> }
> = {
  exercise: { remove: deleteExerciseImage, save: saveBase64ExerciseImage },
  food: { remove: deleteFoodImage, save: saveBase64ImageToFile },
  meal: { remove: deleteMealImage, save: saveBase64MealImage },
};

async function removeAssetUris(
  assetStore: { remove: (uri: string) => Promise<void> },
  uris: string[]
): Promise<void> {
  await Promise.allSettled(uris.map((uri) => assetStore.remove(uri)));
}

export interface ShareImportResult {
  kind: MusclogShareEnvelope['kind'];
  rootId?: string;
  reused: ReusedShareRow[];
  replaced: number;
}

export type NutritionDayImportMode = 'add' | 'replace';

export type ShareImportRequest =
  | { envelope: FoodShareEnvelope | MealShareEnvelope | WorkoutShareEnvelope }
  | { dayMode: NutritionDayImportMode; envelope: NutritionDayShareEnvelope };

export interface ShareDedupeContext {
  reusedLocalId: (table: string, sourceId: string | undefined) => string | undefined;
}

function stringValue(value: unknown): string | undefined {
  return typeof value === 'string' && value ? value : undefined;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function incomingFoodBasis(row: ShareRow): 'per_100g' | 'per_serving' {
  return row.nutrition_basis === 'per_serving' ? 'per_serving' : 'per_100g';
}

function foodBasisMatches(food: Food, row: ShareRow): boolean {
  return food.resolvedNutritionBasis === incomingFoodBasis(row);
}

function foodMacrosMatch(food: Food, row: ShareRow): boolean {
  return MACRO_COLUMNS.every((column) => {
    const incoming = Number(row[column]);
    return Number.isFinite(incoming) && Math.abs(food[column] - incoming) <= IDENTITY_EPSILON;
  });
}

function uniqueStrings(values: (string | undefined)[]): string[] {
  return [...new Set(values.filter((value): value is string => Boolean(value)))];
}

function batches<T>(values: T[]): T[][] {
  const result: T[][] = [];
  for (let index = 0; index < values.length; index += QUERY_VALUE_BATCH_SIZE) {
    result.push(values.slice(index, index + QUERY_VALUE_BATCH_SIZE));
  }

  return result;
}

async function activeFoodsWhereAny(column: string, values: string[]): Promise<Food[]> {
  return (
    await Promise.all(
      batches(values).map((batch) =>
        database
          .get<Food>('foods')
          .query(Q.where(column, Q.oneOf(batch)), Q.where('deleted_at', Q.eq(null)))
          .fetch()
      )
    )
  ).flat();
}

function indexBy<T>(items: T[], getKey: (item: T) => string | undefined): Map<string, T[]> {
  const index = new Map<string, T[]>();
  for (const item of items) {
    const key = getKey(item);
    if (!key) {
      continue;
    }

    const matches = index.get(key);
    if (matches) {
      matches.push(item);
    } else {
      index.set(key, [item]);
    }
  }

  return index;
}

async function resolveFoods(rows: ShareRow[]): Promise<Record<string, string>> {
  const externalIds = uniqueStrings(rows.map((row) => stringValue(row.external_id)));
  const barcodes = uniqueStrings(rows.map((row) => stringValue(row.barcode)));
  const names = uniqueStrings(rows.map((row) => stringValue(row.name)));
  const [externalMatches, barcodeMatches, nameMatches] = await Promise.all([
    activeFoodsWhereAny('external_id', externalIds),
    activeFoodsWhereAny('barcode', barcodes),
    activeFoodsWhereAny('name', names),
  ]);
  const byExternalId = indexBy(externalMatches, (food) => food.externalId);
  const byBarcode = indexBy(barcodeMatches, (food) => food.barcode);
  const byName = indexBy(nameMatches, (food) => food.name);
  const resolutions: Record<string, string> = {};

  for (const row of rows) {
    const sourceId = stringValue(row.id);
    if (!sourceId) {
      continue;
    }

    const externalId = stringValue(row.external_id);
    const barcode = stringValue(row.barcode);
    const name = stringValue(row.name);
    const brand = stringValue(row.brand);
    const match =
      byExternalId.get(externalId ?? '')?.find((food) => foodBasisMatches(food, row)) ??
      byBarcode.get(barcode ?? '')?.find((food) => foodBasisMatches(food, row)) ??
      byName
        .get(name ?? '')
        ?.find(
          (food) =>
            stringValue(food.brand) === brand &&
            foodBasisMatches(food, row) &&
            foodMacrosMatch(food, row)
        );
    if (match) {
      resolutions[sourceId] = match.id;
    }
  }

  return resolutions;
}

function incomingPortionKind(row: ShareRow): 'mass' | 'named' {
  return row.kind === 'named' ? 'named' : 'mass';
}

function incomingPortionScope(row: ShareRow): 'global' | 'private' {
  return row.scope === 'private' ? 'private' : 'global';
}

function portionSizeMatches(stored: null | number | undefined, incoming: unknown): boolean {
  const storedGrams = isFiniteNumber(stored) ? stored : undefined;
  const incomingGrams = isFiniteNumber(incoming) ? incoming : undefined;
  if (storedGrams === undefined || incomingGrams === undefined) {
    return storedGrams === incomingGrams;
  }

  return Math.abs(storedGrams - incomingGrams) <= IDENTITY_EPSILON;
}

function portionIdentityMatches(portion: FoodPortion, row: ShareRow): boolean {
  return (
    portion.name === stringValue(row.name) &&
    portionSizeMatches(portion.gramWeight, row.gram_weight) &&
    portion.resolvedKind === incomingPortionKind(row) &&
    portion.resolvedScope === incomingPortionScope(row)
  );
}

async function activePortionsWhere(...clauses: Q.Clause[]): Promise<FoodPortion[]> {
  return database
    .get<FoodPortion>('food_portions')
    .query(...clauses, Q.where('deleted_at', Q.eq(null)))
    .fetch();
}

function portionCandidates(
  row: ShareRow,
  name: string,
  globalsByName: Map<string, FoodPortion[]>,
  ownedByOwnerId: Map<string, FoodPortion[]>,
  context: ShareDedupeContext
): FoodPortion[] | undefined {
  const ownerType = stringValue(row.owner_type);
  if (!ownerType) {
    return globalsByName.get(name);
  }

  if (ownerType !== 'food') {
    return undefined;
  }

  const reusedOwnerId = context.reusedLocalId('foods', stringValue(row.owner_id));
  return reusedOwnerId ? ownedByOwnerId.get(reusedOwnerId) : undefined;
}

async function resolvePortions(
  rows: ShareRow[],
  context: ShareDedupeContext
): Promise<Record<string, string>> {
  const globalNames = uniqueStrings(
    rows.filter((row) => !stringValue(row.owner_type)).map((row) => stringValue(row.name))
  );
  const ownerLocalIds = uniqueStrings(
    rows
      .filter((row) => stringValue(row.owner_type) === 'food')
      .map((row) => context.reusedLocalId('foods', stringValue(row.owner_id)))
  );
  const [globalMatches, ownedMatches] = await Promise.all([
    Promise.all(
      batches(globalNames).map((batch) =>
        activePortionsWhere(Q.where('name', Q.oneOf(batch)), Q.where('owner_id', Q.eq(null)))
      )
    ).then((matches) => matches.flat()),
    Promise.all(
      batches(ownerLocalIds).map((batch) =>
        activePortionsWhere(Q.where('owner_type', 'food'), Q.where('owner_id', Q.oneOf(batch)))
      )
    ).then((matches) => matches.flat()),
  ]);
  const globalsByName = indexBy(globalMatches, (portion) => portion.name);
  const ownedByOwnerId = indexBy(ownedMatches, (portion) => portion.ownerId);
  const resolutions: Record<string, string> = {};

  for (const row of rows) {
    const sourceId = stringValue(row.id);
    const name = stringValue(row.name);
    if (!sourceId || !name) {
      continue;
    }

    const candidates = portionCandidates(row, name, globalsByName, ownedByOwnerId, context);

    const match = candidates?.find((portion) => portionIdentityMatches(portion, row));
    if (match) {
      resolutions[sourceId] = match.id;
    }
  }

  return resolutions;
}

function workoutCatalogueOrigin(row: ShareRow): string | undefined {
  if (row.source !== 'app' && row.source !== 'user') {
    return undefined;
  }

  const id = row.source === 'app' ? row.id : row.catalogue_origin_id;
  return typeof id === 'string' && exerciseSlugFromId(id) ? id : undefined;
}

// A forwarded plan may contain both the original and a previously imported copy.
function collapseSharedCatalogueCopies(records: Record<string, ShareRow[]>) {
  const preferred = new Map<string, ShareRow>();
  const exercises = records.exercises ?? [];
  for (const row of exercises) {
    const origin = workoutCatalogueOrigin(row);
    if (origin && (!preferred.has(origin) || row.source === 'app')) {
      preferred.set(origin, row);
    }
  }

  const redundant = new Map<unknown, unknown>(
    exercises.flatMap((row) => {
      const match = preferred.get(workoutCatalogueOrigin(row) ?? '');
      return match && match !== row ? [[row.id, match.id] as const] : [];
    })
  );
  if (redundant.size === 0) {
    return records;
  }

  return {
    ...records,
    exercises: exercises.filter((row) => !redundant.has(row.id)),
    workout_template_exercises: (records.workout_template_exercises ?? []).map((row) => ({
      ...row,
      exercise_id: redundant.get(row.exercise_id) ?? row.exercise_id,
    })),
    exercise_aliases: (records.exercise_aliases ?? []).filter(
      (row) => !redundant.has(row.exercise_id)
    ),
    exercise_muscles: (records.exercise_muscles ?? []).filter(
      (row) => !redundant.has(row.exercise_id)
    ),
  };
}

async function resolveExercises(rows: ShareRow[]): Promise<Record<string, string>> {
  const catalogueIds = uniqueStrings(rows.map(workoutCatalogueOrigin));
  const [installed, fallbacks] = await Promise.all([
    fetchByIds<Exercise>(
      'exercises',
      'id',
      catalogueIds,
      Q.where('source', 'app'),
      Q.where('deleted_at', Q.eq(null))
    ),
    fetchByIds<Exercise>(
      'exercises',
      'catalogue_origin_id',
      catalogueIds,
      Q.where('source', 'user'),
      Q.where('deleted_at', Q.eq(null))
    ),
  ]);
  const installedIds = new Set(installed.map((exercise) => exercise.id));
  const fallbackByOrigin = new Map(
    fallbacks.map((exercise) => [exercise.catalogueOriginId, exercise.id])
  );
  return Object.fromEntries(
    rows.flatMap((row) => {
      const originId = workoutCatalogueOrigin(row);
      if (!originId || typeof row.id !== 'string') {
        return [];
      }

      const localId = installedIds.has(originId) ? originId : fallbackByOrigin.get(originId);
      return localId ? [[row.id, localId]] : [];
    })
  );
}

async function resolveMuscles(rows: ShareRow[]): Promise<Record<string, string>> {
  const names = uniqueStrings(rows.map((row) => stringValue(row.name)));
  const matches = await fetchByIds<Muscle>(
    'muscles',
    'name',
    names,
    Q.where('deleted_at', Q.eq(null))
  );
  const byName = indexBy(matches, (muscle) => muscle.name);
  return Object.fromEntries(
    rows.flatMap((row) => {
      const match = byName
        .get(stringValue(row.name) ?? '')
        ?.find((muscle) => muscle.muscleGroup === row.muscle_group);
      return match && typeof row.id === 'string' ? [[row.id, match.id]] : [];
    })
  );
}

const DEDUPE_RESOLVERS: Record<
  Exclude<ShareDedupeStrategy, 'create'>,
  (rows: ShareRow[], context: ShareDedupeContext) => Promise<Record<string, string>>
> = {
  'exercise-identity': resolveExercises,
  'food-identity': resolveFoods,
  'muscle-identity': resolveMuscles,
  'portion-identity': resolvePortions,
};

const ENCRYPT_TRANSFORMS: Record<
  ShareEncryptStrategy,
  (row: ShareRow) => Promise<Record<string, unknown>>
> = {
  'nutrition-log-snapshot': async (row) => {
    const encrypted = await encryptNutritionLogSnapshot(readPlainNutritionLogSnapshotRow(row));
    return {
      logged_calories: encrypted.loggedCalories,
      logged_carbs: encrypted.loggedCarbs,
      logged_fat: encrypted.loggedFat,
      logged_fiber: encrypted.loggedFiber,
      logged_food_name: encrypted.loggedFoodName,
      logged_micros_json: encrypted.loggedMicrosJson,
      logged_protein: encrypted.loggedProtein,
    };
  },
};

async function encryptShareRecords(
  spec: ShareKindSpec,
  records: Record<string, ShareRow[]>
): Promise<Record<string, ShareRow[]>> {
  if (!spec.encrypt) {
    return records;
  }

  const encrypted = { ...records };
  for (const [table, strategy] of Object.entries(spec.encrypt)) {
    const rows = records[table];
    if (!rows) {
      continue;
    }

    encrypted[table] = await Promise.all(
      rows.map(async (row) => ({ ...row, ...(await ENCRYPT_TRANSFORMS[strategy](row)) }))
    );
  }

  return encrypted;
}

interface ReplaceableRecord extends Model {
  date: number;
  deletedAt?: number;
  timezone?: string;
  updatedAt: number;
}

async function existingRowsOnSharedDays(
  table: string,
  rows: ShareRow[]
): Promise<ReplaceableRecord[]> {
  const dayKeys = rows
    .map((row) =>
      typeof row.date === 'number'
        ? utcNormalizedDayKey(row.date, typeof row.timezone === 'string' ? row.timezone : undefined)
        : undefined
    )
    .filter((key): key is number => key !== undefined);
  if (dayKeys.length === 0) {
    return [];
  }

  const range = dayKeyRange(Math.min(...dayKeys), Math.max(...dayKeys));
  const shared = new Set(dayKeys);
  const candidates = await database
    .get<ReplaceableRecord>(table)
    .query(...dayRangeClauses(range), Q.where('deleted_at', Q.eq(null)))
    .fetch();

  return range
    .filterRecords(candidates)
    .filter((row) => shared.has(utcNormalizedDayKey(row.date, row.timezone)));
}

async function buildResolutions(
  spec: ShareKindSpec,
  records: Record<string, ShareRow[]>
): Promise<ShareImportResolutions> {
  const resolutions: ShareImportResolutions = {};
  const context: ShareDedupeContext = {
    reusedLocalId: (table, sourceId) => (sourceId ? resolutions[table]?.[sourceId] : undefined),
  };

  for (const table of spec.tables) {
    const strategy = spec.dedupe[table] ?? 'create';
    if (strategy === 'create') {
      continue;
    }

    const rows = (records[table] ?? []).filter(
      (row) => row.deleted_at == null && row._status !== 'deleted' && typeof row.id === 'string'
    );
    resolutions[table] = await DEDUPE_RESOLVERS[strategy](rows, context);
  }

  return resolutions;
}

export async function importShareEnvelope(request: ShareImportRequest): Promise<ShareImportResult> {
  const { envelope } = request;
  const spec = getShareKindSpec(envelope.kind);
  if (!spec) {
    throw new Error(`Unsupported share kind: ${envelope.kind}`);
  }

  const replaceTable =
    'dayMode' in request && request.dayMode === 'replace' ? spec.replaceable : undefined;

  const assetStore = ASSET_STORES[spec.assetStore];
  const resolvedAssets: Record<string, string | undefined> = {};
  const writtenAssetUris: string[] = [];
  for (const [assetId, asset] of Object.entries(envelope.assets ?? {})) {
    try {
      const uri = await assetStore.save(asset.base64);
      resolvedAssets[assetId] = uri;
      writtenAssetUris.push(uri);
    } catch {
      resolvedAssets[assetId] = undefined;
    }
  }

  const writtenAssetUriSet = new Set(writtenAssetUris);
  const isWorkout = envelope.kind === 'workout' || envelope.kind === 'workoutPlan';
  const records = await encryptShareRecords(
    spec,
    isWorkout ? collapseSharedCatalogueCopies(envelope.records) : envelope.records
  );
  const exerciseOrigins = new Map(
    (records.exercises ?? []).map((row) => [row.id, workoutCatalogueOrigin(row)])
  );

  let committed: { result: ShareImportResult; usedAssetUris: Set<string> };
  try {
    committed = await database.write(async () => {
      const now = Date.now();
      const resolutions = await buildResolutions(spec, records);
      const plan = planShareImport(spec, records, {
        assets: resolvedAssets,
        nowMs: now,
        resolutions,
        rootId: 'rootId' in envelope ? envelope.rootId : undefined,
      });

      const replacing = replaceTable
        ? await existingRowsOnSharedDays(replaceTable, records[replaceTable] ?? [])
        : [];

      await commitPrepared(database, replacing, () => [
        ...replacing.map((log) => prepareSoftDelete(log, now)),
        ...plan.creates.map(({ row, sourceId, table }) =>
          prepareLocalCreateFromRaw(
            database.get(table),
            table === 'exercises'
              ? { ...row, catalogue_origin_id: exerciseOrigins.get(sourceId) ?? null }
              : row
          )
        ),
      ]);
      const usedAssetUris = new Set<string>();
      for (const { row, table } of plan.creates) {
        for (const column of spec.assetColumns[table] ?? []) {
          const value = row[column];
          if (typeof value === 'string' && writtenAssetUriSet.has(value)) {
            usedAssetUris.add(value);
          }
        }
      }

      return {
        result: {
          kind: envelope.kind,
          replaced: replacing.length,
          reused: plan.reused,
          rootId: plan.rootId,
        },
        usedAssetUris,
      };
    });
  } catch (error) {
    await removeAssetUris(assetStore, writtenAssetUris);
    throw error;
  }

  await removeAssetUris(
    assetStore,
    writtenAssetUris.filter((uri) => !committed.usedAssetUris.has(uri))
  );
  return committed.result;
}
