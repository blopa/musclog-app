import { type Model, Q } from '@nozbe/watermelondb';

import { parseDayStartMinutes } from '@/constants/dayStart';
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
import { assertWholeMealPrepDiaryGroups } from '@/database/services/mealPrepDiaryGroups';
import {
  deleteExerciseImage,
  deleteFoodImage,
  deleteMealImage,
  saveBase64ExerciseImage,
  saveBase64ImageToFile,
  saveBase64MealImage,
} from '@/utils/file';
import { foodDayKey, foodDayKeyRange } from '@/utils/foodDay';
import { hasCatalogueOnlyExternalId } from '@/utils/foundationFoodSeed';
import {
  type FoodShareEnvelope,
  isFiniteNumber,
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
  | { envelope: FoodShareEnvelope; localFoodIds?: string[] }
  | { envelope: MealShareEnvelope; localFoodIds?: string[] }
  | { envelope: WorkoutShareEnvelope; localExerciseIds?: string[] }
  | {
      dayMode: NutritionDayImportMode;
      envelope: NutritionDayShareEnvelope;
      localFoodIds?: string[];
    };

export interface ShareDedupeContext {
  reusedLocalId: (table: string, sourceId: string | undefined) => string | undefined;
}

function stringValue(value: unknown): string | undefined {
  return typeof value === 'string' && value ? value : undefined;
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
  const activeFood = Q.where('deleted_at', Q.eq(null));
  const [externalMatches, barcodeMatches, nameMatches] = await Promise.all([
    fetchByIds<Food>('foods', 'external_id', externalIds, activeFood),
    fetchByIds<Food>('foods', 'barcode', barcodes, activeFood),
    fetchByIds<Food>('foods', 'name', names, activeFood),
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
    const isGeneric = hasCatalogueOnlyExternalId({ source: stringValue(row.source), barcode });
    const match =
      byExternalId
        .get(externalId ?? '')
        ?.find(
          (food) => foodBasisMatches(food, row) && hasCatalogueOnlyExternalId(food) === isGeneric
        ) ??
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
  const activePortion = Q.where('deleted_at', Q.eq(null));
  const [globalMatches, ownedMatches] = await Promise.all([
    fetchByIds<FoodPortion>(
      'food_portions',
      'name',
      globalNames,
      Q.where('owner_id', Q.eq(null)),
      activePortion
    ),
    fetchByIds<FoodPortion>(
      'food_portions',
      'owner_id',
      ownerLocalIds,
      Q.where('owner_type', 'food'),
      activePortion
    ),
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

async function resolveExercises(rows: ShareRow[]): Promise<Record<string, string>> {
  const catalogueIds = uniqueStrings(rows.map((row) => stringValue(row.catalogue_origin_id)));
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
      const originId = stringValue(row.catalogue_origin_id);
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
  groupId?: string;
  timezone?: string;
  updatedAt: number;
}

async function existingRowsOnSharedDays(
  table: string,
  rows: ShareRow[],
  dayStartMinutes: number
): Promise<ReplaceableRecord[]> {
  const dayKeys = rows
    .map((row) =>
      typeof row.date === 'number'
        ? foodDayKey(
            row.date,
            typeof row.timezone === 'string' ? row.timezone : undefined,
            dayStartMinutes
          )
        : undefined
    )
    .filter((key): key is number => key !== undefined);
  if (dayKeys.length === 0) {
    return [];
  }

  const range = foodDayKeyRange(Math.min(...dayKeys), Math.max(...dayKeys), {
    dayStartMinutes,
  });
  const shared = new Set(dayKeys);
  const candidates = await database
    .get<ReplaceableRecord>(table)
    .query(...dayRangeClauses(range), Q.where('deleted_at', Q.eq(null)))
    .fetch();

  return range
    .filterRecords(candidates)
    .filter((row) => shared.has(foodDayKey(row.date, row.timezone, dayStartMinutes)));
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
  const preparedRecords = spec.prepareRecords?.(envelope.records) ?? envelope.records;
  const records = await encryptShareRecords(spec, preparedRecords);

  let committed: { result: ShareImportResult; usedAssetUris: Set<string> };
  try {
    committed = await database.write(async () => {
      const now = Date.now();
      const resolutions = await buildResolutions(spec, records);
      for (const id of 'localExerciseIds' in request ? (request.localExerciseIds ?? []) : []) {
        resolutions.exercises = { ...resolutions.exercises, [id]: id };
      }

      for (const id of 'localFoodIds' in request ? (request.localFoodIds ?? []) : []) {
        resolutions.foods = { ...resolutions.foods, [id]: id };
      }

      const plan = planShareImport(spec, records, {
        assets: resolvedAssets,
        nowMs: now,
        prepared: true,
        resolutions,
        rootId: 'rootId' in envelope ? envelope.rootId : undefined,
      });

      const replacing = replaceTable
        ? await existingRowsOnSharedDays(
            replaceTable,
            records[replaceTable] ?? [],
            envelope.kind === 'nutritionDay'
              ? parseDayStartMinutes(envelope.summary.dayStartMinutes)
              : 0
          )
        : [];

      if (replaceTable === 'nutrition_logs') {
        await assertWholeMealPrepDiaryGroups(replacing);
      }

      await commitPrepared(database, replacing, () => [
        ...replacing.map((log) => prepareSoftDelete(log, now)),
        ...plan.creates.map(({ row, table }) =>
          prepareLocalCreateFromRaw(database.get(table), row)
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
