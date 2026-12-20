import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import type MealPrepRecord from '@/database/models/MealPrepRecord';
import type NutritionLog from '@/database/models/NutritionLog';
import { fetchByIds } from '@/database/queryByIds';
import { decryptDatabaseValue, encryptDatabaseValue } from '@/utils/encryption';
import { isMealPrepGroupId } from '@/utils/mealPrepGroupId';

import type {
  MealPrepBatch,
  MealPrepPortion,
  MealPrepRecordKind,
  MealPrepRecords,
} from './mealPrepTypes';

export const MEAL_PREP_TABLE = 'meal_prep_records';
export const liveDiary = Q.where('deleted_at', Q.eq(null));
export const precision = (value: number) => Math.round(value * 1_000_000) / 1_000_000;

const payloads = new WeakMap<MealPrepRecord, { cipher: string; value: object }>();

async function cachePayload(row: MealPrepRecord): Promise<void> {
  const cipher = row.payload;
  if (payloads.get(row)?.cipher === cipher && cipher) {
    return;
  }

  try {
    const value: unknown = JSON.parse(await decryptDatabaseValue(cipher));
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error('Bad payload');
    }

    payloads.set(row, { cipher, value });
  } catch {
    // Never undercount used or reserved stock because an inventory record is unreadable.
    throw new Error('Meal Prep data could not be opened');
  }
}

export function decode<K extends MealPrepRecordKind>(
  row: MealPrepRecord,
  kind: K
): MealPrepRecords[K] | undefined {
  const payload = payloads.get(row);
  return row.kind === kind && payload && payload.cipher === row.payload
    ? (payload.value as MealPrepRecords[K])
    : undefined;
}

export const records = () => database.get<MealPrepRecord>(MEAL_PREP_TABLE);

export async function prepareRecord<K extends MealPrepRecordKind>(
  kind: K,
  payload: MealPrepRecords[K],
  id?: string
): Promise<MealPrepRecord> {
  const cipher = await encryptDatabaseValue(JSON.stringify(payload));
  const result = records().prepareCreate((row) => {
    if (id) {
      row._raw.id = id;
    }

    row.kind = kind;
    row.payload = cipher;
  });
  payloads.set(result, { cipher, value: payload });
  return result;
}

export async function prepareUpdate<K extends MealPrepRecordKind>(
  row: MealPrepRecord,
  kind: K,
  payload: MealPrepRecords[K]
): Promise<MealPrepRecord> {
  if (row.kind !== kind) {
    throw new Error('Meal Prep record type mismatch');
  }

  const cipher = await encryptDatabaseValue(JSON.stringify(payload));
  const result = row.prepareUpdate((target) => {
    target.payload = cipher;
  });
  payloads.set(result, { cipher, value: payload });
  return result;
}

export function recordsOf<K extends MealPrepRecordKind>(
  rows: readonly MealPrepRecord[],
  kind: K
): (MealPrepRecords[K] & { id: string })[] {
  return rows.flatMap((row) => {
    const value = decode(row, kind);
    return value ? [{ ...value, id: row.id }] : [];
  });
}

export async function activeDiaryRows(
  portions: readonly MealPrepPortion[]
): Promise<NutritionLog[]> {
  const live = portions.filter((portion) => portion.groupId && !portion.undone);
  const [byId, oldGroups] = await Promise.all([
    fetchByIds<NutritionLog>(
      'nutrition_logs',
      'id',
      live.flatMap((p) => p.logIds ?? []),
      liveDiary
    ),
    fetchByIds<NutritionLog>(
      'nutrition_logs',
      'group_id',
      live.flatMap((p) => (!p.logIds && p.groupId ? [p.groupId] : [])),
      liveDiary
    ),
  ]);
  return [...byId, ...oldGroups];
}

export function resolveBatches(
  rows: readonly MealPrepRecord[],
  portions: readonly MealPrepPortion[],
  activeGroups: ReadonlySet<string>
): MealPrepBatch[] {
  const planned = recordsOf(rows, 'reservation').filter((r) => r.status === 'planned');
  return recordsOf(rows, 'batch').map((data) => {
    const events = portions.filter(
      (event) =>
        event.batchId === data.id &&
        !event.undone &&
        (!event.groupId || activeGroups.has(event.groupId))
    );
    const used = precision(events.reduce((sum, event) => sum + event.servings, 0));
    const remaining = Math.max(0, precision(data.servings - used));
    const reserved = planned
      .filter((entry) => entry.batchId === data.id)
      .reduce((sum, entry) => sum + entry.servings, 0);
    return {
      ...data,
      remaining,
      unassigned: Math.max(0, precision(remaining - reserved)),
      closed: remaining === 0 || events.some((event) => event.kind === 'closed'),
      yieldLocked: portions.some((event) => event.batchId === data.id),
      portions: events,
    };
  });
}

export async function loadLedger() {
  const rows = await records().query(Q.sortBy('created_at', Q.desc)).fetch();
  await Promise.all(rows.map(cachePayload));
  const portions = recordsOf(rows, 'portion');
  const diary = await activeDiaryRows(portions);
  const groups = new Set(diary.flatMap((row) => (row.groupId ? [row.groupId] : [])));
  return { rows, portions, diary, groups, batches: resolveBatches(rows, portions, groups) };
}

/** Run inside a WatermelonDB writer before ordinary diary Undo prepares any restore. */
export async function validateMealPrepDiaryRestore(logs: readonly NutritionLog[]): Promise<void> {
  const groupIds = new Set(
    logs.flatMap((log) => (log.groupId && isMealPrepGroupId(log.groupId) ? [log.groupId] : []))
  );
  if (!groupIds.size) {
    return;
  }

  const { portions, batches, groups } = await loadLedger();
  const restoreIds = new Set(logs.map((log) => log.id));
  const history = await fetchByIds<NutritionLog>('nutrition_logs', 'group_id', [...groupIds]);
  const stockNeeded = new Map<string, number>();
  for (const id of groupIds) {
    const event = portions.find((portion) => portion.groupId === id);
    if (!event || event.undone) {
      throw new Error('This Meal Prep portion cannot be restored');
    }

    if (history.some((log) => log.groupId === id && log.deletedAt && !restoreIds.has(log.id))) {
      throw new Error('Restore the whole Meal Prep portion, not one ingredient');
    }

    if (!event.batchId || groups.has(id)) {
      continue;
    }

    stockNeeded.set(
      event.batchId,
      precision((stockNeeded.get(event.batchId) ?? 0) + event.servings)
    );
  }

  for (const [id, quantity] of stockNeeded) {
    const batch = batches.find((item) => item.id === id);
    if (!batch || batch.closed || batch.unassigned < quantity) {
      throw new Error('Not enough unassigned stock to restore this Meal Prep portion');
    }
  }
}
