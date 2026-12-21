import type { Model } from '@nozbe/watermelondb';
import { randomUUID } from 'expo-crypto';

import { commitPrepared } from '@/database/commitPrepared';
import { database } from '@/database/database-instance';
import { encryptNutritionLogSnapshot } from '@/database/encryptionHelpers';
import type Food from '@/database/models/Food';
import type Meal from '@/database/models/Meal';
import type MealPrepRecord from '@/database/models/MealPrepRecord';
import type NutritionLog from '@/database/models/NutritionLog';
import type { MealType } from '@/database/models/NutritionLog';
import { prepareSoftDelete } from '@/database/prepareSoftDelete';
import { fetchMapByIds } from '@/database/queryByIds';
import { resolveMeals } from '@/database/services/mealResolution';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { publishNutritionChanges } from '@/database/services/NutritionService';
import { NutritionTargetService } from '@/database/services/NutritionTargetService';
import {
  consumedDateTimeOnDay,
  formatLocalCalendarDayIso,
  parseLocalCalendarDate,
} from '@/utils/calendarDate';
import { mealPrepGroupId } from '@/utils/mealPrepGroupId';
import { type MealNutrients, scaleMealNutrients, ZERO_MEAL_NUTRIENTS } from '@/utils/recipeGraph';
import { normalizeShoppingUnit } from '@/utils/shoppingUnits';

import {
  decode,
  loadLedger,
  MEAL_PREP_TABLE,
  precision,
  prepareRecord,
  prepareUpdate,
  recordsOf,
} from './mealPrepLedger';
import type {
  MealPrepBatch,
  MealPrepBatchData,
  MealPrepBatchInput,
  MealPrepBudget,
  MealPrepBudgetInput,
  MealPrepCookInput,
  MealPrepCookPlan,
  MealPrepImportItem,
  MealPrepIngredient,
  MealPrepLogInput,
  MealPrepLogReservationInput,
  MealPrepPortion,
  MealPrepPortionData,
  MealPrepPortionInput,
  MealPrepReservation,
  MealPrepReservationInput,
  MealPrepShoppingInput,
  MealPrepShoppingItem,
  MealPrepShoppingOverride,
  MealPrepState,
  MealPrepUnit,
} from './mealPrepTypes';

export type * from './mealPrepTypes';

const mealTypes: readonly MealType[] = ['breakfast', 'lunch', 'dinner', 'snack', 'other'];
const MAX_SERVINGS = 1_000;
const MAX_BATCH_GRAMS = 1_000_000;
const MAX_PORTION_ROWS = 220;

async function settled<T>(operations: readonly (T | Promise<T>)[]): Promise<T[]> {
  const values = await Promise.allSettled(operations);
  return values.map((value) => {
    if (value.status === 'rejected') {
      throw value.reason;
    }

    return value.value;
  });
}

async function commitMealPrep(
  existing: Model[],
  prepare: () => (Model | Promise<Model>)[] | Promise<(Model | Promise<Model>)[]>
): Promise<void> {
  // A concurrent async preparation must settle before commitPrepared restores
  // existing models on failure, or it can leave pending changes after rollback.
  return commitPrepared(database, existing, async () => settled(await prepare()));
}

function day(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error('Choose a valid date');
  }

  const parsed = parseLocalCalendarDate(value);
  if (!Number.isFinite(parsed.getTime()) || formatLocalCalendarDayIso(parsed) !== value) {
    throw new Error('Choose a valid date');
  }

  return parsed;
}

function positive(value: number, max: number, label: string): number {
  const result = precision(value);
  if (!Number.isFinite(result) || result <= 0 || result > max) {
    throw new Error('Enter a valid ' + label);
  }

  return result;
}

function optionalText(value?: string, max = 500): string | undefined {
  const result = value?.trim();
  if (result && result.length > max) {
    throw new Error('Text is too long');
  }

  return result || undefined;
}

function timestamp(date: Date, consumedTime?: Date) {
  if (
    !Number.isFinite(date.getTime()) ||
    (consumedTime && !Number.isFinite(consumedTime.getTime()))
  ) {
    throw new Error('Choose a valid logging date and time');
  }

  return consumedDateTimeOnDay(date, consumedTime);
}

function validateMealType(value: MealType): void {
  if (!mealTypes.includes(value)) {
    throw new Error('Choose a valid meal type');
  }
}

function batchInput(input: MealPrepBatchInput): MealPrepBatchInput {
  day(input.cookedOn);
  return {
    ...input,
    multiplier: positive(input.multiplier, 100, 'recipe amount'),
    servings: positive(input.servings, MAX_SERVINGS, 'serving count'),
    cookedGrams:
      input.cookedGrams === undefined
        ? undefined
        : positive(input.cookedGrams, MAX_BATCH_GRAMS, 'cooked weight'),
    note: optionalText(input.note),
  };
}

function getBatch(batches: readonly MealPrepBatch[], id: string): MealPrepBatch {
  const batch = batches.find((item) => item.id === id);
  if (!batch) {
    throw new Error('This cooked batch no longer exists');
  }

  return batch;
}

function getRow(rows: readonly MealPrepRecord[], id: string): MealPrepRecord {
  const row = rows.find((item) => item.id === id);
  if (!row) {
    throw new Error('This Meal Prep item no longer exists');
  }

  return row;
}

function operationKey(input?: string): string {
  const value = input ?? randomUUID();
  if (!/^[\w-]{4,80}$/.test(value)) {
    throw new Error('Invalid Meal Prep operation ID');
  }

  return value;
}

function existingPortion(
  portions: readonly MealPrepPortion[],
  id: string,
  batchId: string | undefined,
  kind: MealPrepPortion['kind'],
  reservationId?: string
): MealPrepPortion | undefined {
  const item = portions.find((event) => event.id === id);
  if (
    item &&
    (item.kind !== kind || item.batchId !== batchId || item.reservationId !== reservationId)
  ) {
    throw new Error('This Meal Prep operation ID is already in use');
  }

  return item;
}

async function resolveRecipeSnapshot(
  recipeId: string,
  multiplier: number
): Promise<{ recipe: Meal; ingredients: MealPrepIngredient[] }> {
  const resolved = (await resolveMeals([recipeId])).get(recipeId);
  if (!resolved || resolved.meal.deletedAt || resolved.meal.isArchived) {
    throw new Error('Choose an active saved recipe');
  }

  if (
    resolved.issues.length ||
    !resolved.lines.length ||
    resolved.lines.length > MAX_PORTION_ROWS
  ) {
    throw new Error('This recipe has missing or unsupported ingredients');
  }

  const foods = await fetchMapByIds<Food>(
    'foods',
    'id',
    resolved.lines.map((line) => line.foodId)
  );
  const ingredients = resolved.lines.map((line): MealPrepIngredient => {
    const food = foods.get(line.foodId);
    if (!food || food.deletedAt || !line.nutrients) {
      throw new Error('This recipe contains a missing or deleted ingredient');
    }

    const grams = positive(line.referenceGrams * multiplier, MAX_BATCH_GRAMS, 'ingredient amount');
    const nutrients = scaleMealNutrients(line.nutrients, multiplier);
    if (Object.values(nutrients).some((value) => !Number.isFinite(value) || value < 0)) {
      throw new Error('This recipe contains invalid nutrient data');
    }

    const microScale =
      multiplier *
      (food.resolvedNutritionBasis === 'per_serving' ? line.amount : line.referenceGrams / 100);
    const micros = Object.fromEntries(
      Object.entries(food.micros ?? {}).flatMap(([key, value]) =>
        typeof value === 'number' && Number.isFinite(value) && value >= 0
          ? [[key, value * microScale]]
          : []
      )
    );
    return { foodId: food.id, name: food.name, grams, nutrients, micros };
  });
  return { recipe: resolved.meal, ingredients };
}

async function snapshotBatch(input: MealPrepBatchInput): Promise<MealPrepBatchData> {
  const clean = batchInput(input);
  const { recipe, ingredients } = await resolveRecipeSnapshot(clean.recipeId, clean.multiplier);
  return { ...clean, name: recipe.name, ingredients };
}

function toServings(batch: MealPrepBatchData, quantity: number, unit: MealPrepUnit): number {
  const clean = positive(
    quantity,
    unit === 'grams' ? MAX_BATCH_GRAMS : MAX_SERVINGS,
    'portion amount'
  );
  if (unit === 'servings') {
    return clean;
  }

  if (unit !== 'grams' || !batch.cookedGrams) {
    throw new Error('Enter the measured cooked weight first');
  }

  return positive((clean * batch.servings) / batch.cookedGrams, MAX_SERVINGS, 'portion amount');
}

function cookedGramsOf(batch: MealPrepBatchData, servings: number): number | undefined {
  return batch.cookedGrams ? precision((batch.cookedGrams * servings) / batch.servings) : undefined;
}

async function preparePortionLogs(
  snapshot: MealPrepBatchData,
  servings: number,
  groupId: string,
  consumed: ReturnType<typeof timestamp>,
  mealType: MealType
): Promise<NutritionLog[]> {
  const rawGrams = snapshot.ingredients.reduce((sum, line) => sum + line.grams, 0);
  const yieldRatio = (snapshot.cookedGrams ?? rawGrams) / rawGrams;
  const scale = servings / snapshot.servings;
  return Promise.all(
    snapshot.ingredients.map(async (ingredient) => {
      const totalGrams = ingredient.grams * yieldRatio;
      const inverse = 100 / totalGrams;
      const totals = scaleMealNutrients(ingredient.nutrients, inverse);
      const encrypted = await encryptNutritionLogSnapshot({
        loggedFoodName: ingredient.name,
        loggedCalories: totals.calories,
        loggedProtein: totals.protein,
        loggedCarbs: totals.carbs,
        loggedFat: totals.fat,
        loggedFiber: totals.fiber,
        loggedMicros: Object.fromEntries(
          Object.entries(ingredient.micros).flatMap(([key, value]) =>
            typeof value === 'number' ? [[key, value * inverse]] : []
          )
        ),
      });
      return database.get<NutritionLog>('nutrition_logs').prepareCreate((row) => {
        row.foodId = ingredient.foodId;
        row.date = consumed.timestamp;
        row.timezone = consumed.timezone;
        row.type = mealType;
        row.amount = totalGrams * scale;
        row.loggedFoodNameRaw = encrypted.loggedFoodName;
        row.loggedCaloriesRaw = encrypted.loggedCalories;
        row.loggedProteinRaw = encrypted.loggedProtein;
        row.loggedCarbsRaw = encrypted.loggedCarbs;
        row.loggedFatRaw = encrypted.loggedFat;
        row.loggedFiberRaw = encrypted.loggedFiber;
        row.loggedMicrosRaw = encrypted.loggedMicrosJson;
        row.snapshotBasis = 'per_100g';
        row.groupId = groupId;
        row.loggedMealName = snapshot.name;
      });
    })
  );
}

type LogWrite = { portion: MealPrepPortion; logs?: NutritionLog[] };

async function writeLog(input: MealPrepLogInput): Promise<LogWrite> {
  const id = operationKey(input.operationId);
  const consumed = timestamp(input.date, input.consumedTime);
  validateMealType(input.mealType);
  const { rows, portions, batches } = await loadLedger();
  const prior = existingPortion(portions, id, input.batchId, 'logged', input.reservationId);
  if (prior) {
    return { portion: prior };
  }

  const batch = getBatch(batches, input.batchId);
  const servings = toServings(batch, input.quantity, input.unit);
  const reservation = input.reservationId ? getRow(rows, input.reservationId) : undefined;
  const reserved = reservation ? decode(reservation, 'reservation') : undefined;
  if (
    reservation &&
    (!reserved || reserved.status !== 'planned' || reserved.batchId !== batch.id)
  ) {
    throw new Error('This meal is no longer reserved from this batch');
  }

  if (batch.closed || servings > precision(batch.unassigned + (reserved?.servings ?? 0))) {
    throw new Error('Not enough unassigned stock for this portion');
  }

  const groupId = mealPrepGroupId(id);
  const data = {
    batchId: batch.id,
    reservationId: input.reservationId,
    kind: 'logged',
    servings,
    grams: cookedGramsOf(batch, servings),
    date: formatLocalCalendarDayIso(input.date),
    mealType: input.mealType,
    groupId,
  } satisfies MealPrepPortionData;
  const logs = await preparePortionLogs(batch, servings, groupId, consumed, input.mealType);
  const linkedData = { ...data, logIds: logs.map((log) => log.id) };
  await commitMealPrep(reservation ? [reservation] : [], () => [
    ...logs,
    prepareRecord('portion', linkedData, id),
    ...(reservation && reserved
      ? [prepareUpdate(reservation, 'reservation', { ...reserved, status: 'logged' })]
      : []),
  ]);
  return { portion: { ...linkedData, id }, logs };
}

async function writeDiscard(
  input: MealPrepPortionInput,
  kind: 'discarded' | 'closed'
): Promise<MealPrepPortion> {
  const id = operationKey(input.operationId);
  const { rows, portions, batches } = await loadLedger();
  const prior = existingPortion(portions, id, input.batchId, kind);
  if (prior) {
    return prior;
  }

  const batch = getBatch(batches, input.batchId);
  if (batch.closed) {
    throw new Error('This batch is already closed');
  }

  const quantity =
    kind === 'closed' ? batch.remaining : toServings(batch, input.quantity, input.unit);
  if (kind === 'discarded' && quantity > batch.unassigned) {
    throw new Error('Not enough unassigned stock; release reservations first');
  }

  const stale =
    kind === 'closed'
      ? recordsOf(rows, 'reservation').filter(
          (entry) => entry.batchId === batch.id && entry.status === 'planned'
        )
      : [];
  const reservationRows = stale.map((entry) => getRow(rows, entry.id));
  const data = {
    batchId: batch.id,
    kind,
    servings: quantity,
    grams: cookedGramsOf(batch, quantity),
    date: formatLocalCalendarDayIso(new Date()),
  } satisfies MealPrepPortionData;
  await commitMealPrep(reservationRows, () => [
    prepareRecord('portion', data, id),
    ...stale.map((entry, index) =>
      prepareUpdate(reservationRows[index], 'reservation', { ...entry, status: 'skipped' })
    ),
  ]);
  return { ...data, id };
}

function budgetInput(input: MealPrepBudgetInput): MealPrepBudgetInput {
  day(input.date);
  const shares: MealPrepBudgetInput['shares'] = {};
  for (const [type, raw] of Object.entries(input.shares)) {
    validateMealType(type as MealType);
    if (!Number.isFinite(raw) || raw < 0 || raw > 100) {
      throw new Error('Invalid meal budget share');
    }

    shares[type as MealType] = precision(raw);
  }

  if (precision(Object.values(shares).reduce((sum, share) => sum + share, 0)) > 100) {
    throw new Error('Meal budget shares must total at most 100%');
  }

  return { date: input.date, shares };
}

export function allocateMealPrepBudgets(
  input: MealPrepBudgetInput,
  targets: MealNutrients | null
): MealPrepBudget {
  const clean = budgetInput(input);
  const allocations: MealPrepBudget['allocations'] = {};
  if (!targets) {
    return { ...clean, targets, allocations, unallocated: null };
  }

  const types = mealTypes.filter((type) => clean.shares[type] !== undefined);
  const remainder = Math.max(
    0,
    100 - types.reduce((sum, type) => sum + (clean.shares[type] ?? 0), 0)
  );
  const split = [...types.map((type) => clean.shares[type] ?? 0), remainder];
  const unallocated = { ...ZERO_MEAL_NUTRIENTS };
  const normalized = { ...ZERO_MEAL_NUTRIENTS };
  for (const type of types) {
    allocations[type] = { ...ZERO_MEAL_NUTRIENTS };
  }

  for (const key of Object.keys(ZERO_MEAL_NUTRIENTS) as (keyof MealNutrients)[]) {
    const unit = key === 'calories' ? 1 : 10;
    const target = Math.round(Math.max(0, targets[key]) * unit);
    normalized[key] = target / unit;
    const raw = split.map((share) => (share / 100) * target);
    const quantized = raw.map(Math.floor);
    const ranked = raw
      .map((value, i) => ({ index: i, fraction: value - quantized[i] }))
      .sort((a, b) => b.fraction - a.fraction || a.index - b.index);
    const extra = target - quantized.reduce((sum, value) => sum + value, 0);
    for (const { index } of ranked.slice(0, extra)) {
      quantized[index] += 1;
    }

    types.forEach((type, i) => {
      const row = allocations[type];
      if (row) {
        row[key] = quantized[i] / unit;
      }
    });
    unallocated[key] = quantized[types.length] / unit;
  }

  return { ...clean, targets: normalized, allocations, unallocated };
}

async function previewBudgets(input: MealPrepBudgetInput): Promise<MealPrepBudget> {
  const clean = budgetInput(input);
  const current = await NutritionGoalService.getCurrent();
  if (!current) {
    return allocateMealPrepBudgets(clean, null);
  }

  const target = await NutritionTargetService.resolve(current, day(clean.date));
  return allocateMealPrepBudgets(clean, {
    calories: target.totalCalories,
    protein: target.protein,
    carbs: target.carbs,
    fat: target.fats,
    fiber: target.fiber,
  });
}

function reservationInput(input: MealPrepReservationInput) {
  day(input.date);
  validateMealType(input.mealType);
  if (!input.recipeId && !input.batchId) {
    throw new Error('Choose a recipe or cooked batch');
  }

  return {
    ...input,
    servings: positive(input.servings, MAX_SERVINGS, 'serving count'),
    note: optionalText(input.note),
  };
}

function cookInput(input: MealPrepCookInput) {
  day(input.date);
  return {
    ...input,
    multiplier: positive(input.multiplier, 100, 'recipe amount'),
    expectedServings: positive(input.expectedServings, MAX_SERVINGS, 'serving count'),
    note: optionalText(input.note),
  };
}

function shoppingOverrideKey(id: string, cookScope?: readonly string[]): string {
  return JSON.stringify([id, cookScope ? [...cookScope].sort() : null]);
}

function contributingCookIds(cookPlans: readonly MealPrepCookPlan[], id: string): string[] {
  return cookPlans
    .filter(
      (cook) =>
        cook.status === 'planned' && cook.ingredients.some((line) => 'food-' + line.foodId === id)
    )
    .map((cook) => cook.id);
}

function groceryRows(
  cookPlans: readonly MealPrepCookPlan[],
  overrides: readonly MealPrepShoppingOverride[],
  selected?: readonly string[]
): MealPrepShoppingItem[] {
  const selectedIds = selected ? new Set(selected) : undefined;
  const allContributorCounts = new Map<string, number>();
  const derived = new Map<string, MealPrepShoppingItem & { sourceIds: string[] }>();
  for (const cook of cookPlans) {
    if (cook.status !== 'planned') {
      continue;
    }

    if (selectedIds) {
      for (const foodId of new Set(cook.ingredients.map((ingredient) => ingredient.foodId))) {
        const id = 'food-' + foodId;
        allContributorCounts.set(id, (allContributorCounts.get(id) ?? 0) + 1);
      }

      if (!selectedIds.has(cook.id)) {
        continue;
      }
    }

    for (const ingredient of cook.ingredients) {
      const id = 'food-' + ingredient.foodId;
      const item = derived.get(id);
      if (item) {
        item.quantity = precision(item.quantity + ingredient.grams);
        if (!item.sourceIds.includes(cook.id)) {
          item.sourceIds.push(cook.id);
        }

        if (!item.sources.includes(cook.name)) {
          item.sources.push(cook.name);
        }
      } else {
        derived.set(id, {
          id,
          name: ingredient.name,
          quantity: ingredient.grams,
          unit: 'g',
          checked: false,
          manual: false,
          sources: [cook.name],
          sourceIds: [cook.id],
        });
      }
    }
  }

  const overrideById = new Map(
    overrides.map((override) => [shoppingOverrideKey(override.id, override.cookScope), override])
  );
  const items = [...derived.values()].flatMap(({ sourceIds, ...item }) => {
    // Views containing every contributing cook share the full-list item.
    const cookScope =
      selectedIds && sourceIds.length < (allContributorCounts.get(item.id) ?? 0)
        ? [...sourceIds].sort()
        : undefined;
    const scopedItem = cookScope ? { ...item, cookScope } : item;
    const override = overrideById.get(shoppingOverrideKey(item.id, cookScope));
    if (!override) {
      return [scopedItem];
    }

    const changed =
      override.baseQuantity !== item.quantity ||
      String([...(override.baseSourceIds ?? [])].sort()) !== String([...sourceIds].sort());
    if (override.hidden && !changed) {
      return [];
    }

    return [
      {
        ...scopedItem,
        // Preserve explicit overrides; regenerate only values the user never changed.
        name: override.name,
        quantity:
          override.unit === item.unit && override.quantity === override.baseQuantity
            ? item.quantity
            : override.quantity,
        unit: override.unit,
        checked: override.checked && !changed,
        ...(changed ? { changed: true } : {}),
      },
    ];
  });
  return [...items, ...overrides.filter((override) => override.manual && !override.hidden)].sort(
    (a, b) => Number(a.checked) - Number(b.checked) || a.name.localeCompare(b.name)
  );
}

async function prepareImport(items: readonly MealPrepImportItem[]): Promise<MealPrepRecord[]> {
  if (!items.length || items.length > 200) {
    throw new Error('Invalid meal plan length');
  }

  return Promise.all(
    items.map((item) => {
      const input = reservationInput(item);
      const name = optionalText(item.name, 150);
      if (!name || !item.recipeId) {
        throw new Error('Each planned meal needs a saved recipe');
      }

      return prepareRecord('reservation', { ...input, name, status: 'planned' });
    })
  );
}

function planningEnabled(rows: readonly MealPrepRecord[]): boolean {
  return recordsOf(rows, 'preference')[0]?.planningEnabled ?? true;
}

function requirePlanning(rows: readonly MealPrepRecord[]): void {
  if (!planningEnabled(rows)) {
    throw new Error('Resume meal planning before changing your plan');
  }
}

export class MealPrepSlotOccupiedError extends Error {
  constructor() {
    super('This meal slot is no longer open');
    this.name = 'MealPrepSlotOccupiedError';
  }
}

function requireOpenSlots(
  previous: readonly Pick<MealPrepReservation, 'date' | 'mealType' | 'status'>[],
  inputs: readonly Pick<MealPrepReservationInput, 'date' | 'mealType' | 'id'>[]
): void {
  const key = ({ date, mealType }: Pick<MealPrepReservationInput, 'date' | 'mealType'>) =>
    `${date}:${mealType}`;
  const occupied = new Set(previous.filter(({ status }) => status !== 'skipped').map(key));
  for (const input of inputs) {
    const slot = key(input);
    if (input.id || occupied.has(slot)) {
      throw new MealPrepSlotOccupiedError();
    }

    occupied.add(slot);
  }
}

/** Build only prepared reservation rows; call inside the writer that commits recipe/food rows. */
export async function prepareMealPrepImport(
  items: readonly MealPrepImportItem[],
  options?: { requireOpenSlot?: boolean }
): Promise<MealPrepRecord[]> {
  const { rows } = await loadLedger();
  requirePlanning(rows);
  if (options?.requireOpenSlot) {
    requireOpenSlots(recordsOf(rows, 'reservation'), items);
  }

  return prepareImport(items);
}

async function saveReservations(
  inputs: readonly MealPrepReservationInput[],
  options?: { requireOpenSlot?: boolean }
): Promise<MealPrepReservation[]> {
  if (!inputs.length || inputs.length > 200) {
    throw new Error('Invalid meal plan length');
  }

  return database.write(async () => {
    const { rows, batches } = await loadLedger();
    requirePlanning(rows);
    const previous = recordsOf(rows, 'reservation');
    const updates = new Set(inputs.flatMap((entry) => (entry.id ? [entry.id] : [])));
    if (updates.size !== inputs.filter((entry) => !!entry.id).length) {
      throw new Error('A planned meal can be edited only once per action');
    }

    const clean = inputs.map(reservationInput);
    if (options?.requireOpenSlot) {
      requireOpenSlots(previous, clean);
    }

    const names = await fetchMapByIds<Meal>(
      'meals',
      'id',
      clean.flatMap((input) => (!input.batchId && input.recipeId ? [input.recipeId] : []))
    );
    const used = new Map<string, number>();
    for (const entry of previous) {
      if (entry.status !== 'planned' || !entry.batchId || updates.has(entry.id)) {
        continue;
      }

      used.set(entry.batchId, precision((used.get(entry.batchId) ?? 0) + entry.servings));
    }

    const existing = clean.flatMap((input) => {
      if (!input.id) {
        return [];
      }

      const record = getRow(rows, input.id);
      if (decode(record, 'reservation')?.status !== 'planned') {
        throw new Error('Only planned meals can be changed');
      }

      return [record];
    });
    const data = clean.map((input) => {
      const { id, ...fields } = input;
      let name: string;
      let recipeId = input.recipeId;
      if (input.batchId) {
        const batch = getBatch(batches, input.batchId);
        const total = precision((used.get(batch.id) ?? 0) + input.servings);
        if (batch.closed || total > batch.remaining) {
          throw new Error('Not enough stock to reserve these meals');
        }

        used.set(batch.id, total);
        name = batch.name;
        recipeId = batch.recipeId;
      } else {
        const meal = recipeId ? names.get(recipeId) : undefined;
        if (!meal || meal.deletedAt || meal.isArchived) {
          throw new Error('Choose an active saved recipe');
        }

        name = meal.name;
      }

      return {
        id,
        value: { ...fields, recipeId, name, status: 'planned' as const },
      };
    });
    let prepared: MealPrepRecord[] = [];
    await commitMealPrep(existing, async () => {
      prepared = await settled(
        data.map(({ id, value }) =>
          id
            ? prepareUpdate(getRow(existing, id), 'reservation', value)
            : prepareRecord('reservation', value)
        )
      );
      return prepared;
    });
    return data.map(({ value }, i) => ({ ...value, id: prepared[i].id }));
  });
}

function viewNewBatch(data: MealPrepBatchData, id: string): MealPrepBatch {
  return {
    ...data,
    id,
    remaining: data.servings,
    unassigned: data.servings,
    portions: [],
    closed: false,
  };
}

async function adjustLoggedPortion(
  operationId: string,
  ratio: number,
  expectedServings?: number
): Promise<MealPrepPortion> {
  const { event, logs } = await database.write(async () => {
    const { rows, portions, batches, diary } = await loadLedger();
    const event = portions.find((item) => item.id === operationId);
    if (!event?.groupId || event.undone || event.kind !== 'logged') {
      throw new Error('This Meal Prep portion no longer exists');
    }

    const logs = diary.filter((row) => row.groupId === event.groupId);
    if (!logs.length) {
      throw new Error('This diary portion no longer exists');
    }

    if (expectedServings !== undefined && precision(expectedServings) !== event.servings) {
      throw new Error('This portion changed; reopen it and try again');
    }

    const servings = positive(event.servings * ratio, MAX_SERVINGS, 'portion amount');
    const scale = servings / event.servings;
    if (scale === 1) {
      return { event, logs: [] };
    }

    const batch = event.batchId ? getBatch(batches, event.batchId) : undefined;
    if (
      batch &&
      (precision(servings - event.servings) > batch.unassigned || (batch.closed && scale > 1))
    ) {
      throw new Error('Not enough unassigned stock for this portion');
    }

    const next = {
      ...event,
      servings,
      grams: event.grams === undefined ? undefined : precision(event.grams * scale),
    };
    const row = getRow(rows, operationId);
    await commitMealPrep([row, ...logs], () => [
      ...logs.map((log) =>
        log.prepareUpdate((target) => {
          target.amount *= scale;
        })
      ),
      prepareUpdate(row, 'portion', next),
    ]);
    return { event: next, logs };
  });
  if (logs.length) {
    publishNutritionChanges('MealPrep.scaleLoggedPortion', { updated: logs });
  }

  return event;
}

async function releasePortion(operationId: string, detach = false): Promise<void> {
  const { logs, kept } = await database.write(async () => {
    const { rows, portions, diary } = await loadLedger();
    const event = portions.find((item) => item.id === operationId);
    if (event?.undone) {
      return { logs: [], kept: [] };
    }

    if (!event) {
      throw new Error('This Meal Prep portion no longer exists');
    }

    if (detach && !event.groupId) {
      throw new Error('This portion is not in the food diary');
    }

    const row = getRow(rows, operationId);
    const logs = event.groupId ? diary.filter((log) => log.groupId === event.groupId) : [];
    const ordinaryGroup = detach ? randomUUID() : undefined;
    await commitMealPrep([row, ...logs], () => [
      ...logs.map((log) =>
        detach
          ? log.prepareUpdate((record) => {
              record.groupId = ordinaryGroup;
            })
          : prepareSoftDelete(log, Date.now())
      ),
      prepareUpdate(row, 'portion', { ...event, undone: true }),
    ]);
    return { logs: detach ? [] : logs, kept: detach ? logs : [] };
  });
  if (logs.length || kept.length) {
    publishNutritionChanges('MealPrep.releasePortion', { updated: kept, deleted: logs });
  }
}

export const mealPrep = {
  async list(options?: { includeBudgetPreviews?: boolean }): Promise<MealPrepState> {
    const { rows, batches } = await loadLedger();
    return {
      planningEnabled: planningEnabled(rows),
      batches,
      cookPlans: recordsOf(rows, 'cook'),
      reservations: recordsOf(rows, 'reservation'),
      budgets: options?.includeBudgetPreviews
        ? await Promise.all(recordsOf(rows, 'budget').map(previewBudgets))
        : recordsOf(rows, 'budget').map((entry) => allocateMealPrepBudgets(entry, null)),
    };
  },

  subscribe(listener: () => void): () => void {
    const subscription = database
      .withChangesForTables([MEAL_PREP_TABLE, 'nutrition_logs'])
      .subscribe(listener);
    return () => subscription.unsubscribe();
  },

  async setPlanningEnabled(enabled: boolean): Promise<void> {
    return database.write(async () => {
      const { rows } = await loadLedger();
      const existing = rows.find((row) => row.kind === 'preference');
      if (enabled === planningEnabled(rows)) {
        return;
      }

      const data = { planningEnabled: enabled };
      await commitMealPrep(existing ? [existing] : [], () => [
        existing ? prepareUpdate(existing, 'preference', data) : prepareRecord('preference', data),
      ]);
    });
  },

  async createBatch(input: MealPrepBatchInput): Promise<MealPrepBatch> {
    return database.write(async () => {
      const data = await snapshotBatch(input);
      const record = await prepareRecord('batch', data);
      await database.batch(record);
      return viewNewBatch(data, record.id);
    });
  },

  async updateBatch(
    id: string,
    patch: Partial<Omit<MealPrepBatchInput, 'recipeId'>> & { name?: string }
  ): Promise<MealPrepBatch> {
    return database.write(async () => {
      const { rows, batches, portions } = await loadLedger();
      const batch = getBatch(batches, id);
      const proposed = batchInput({ ...batch, ...patch });
      const name = optionalText(patch.name ?? batch.name, 150);
      if (!name) {
        throw new Error('Enter a batch name');
      }

      const changed =
        proposed.multiplier !== batch.multiplier ||
        proposed.servings !== batch.servings ||
        proposed.cookedGrams !== batch.cookedGrams;
      if (changed && portions.some((event) => event.batchId === id)) {
        throw new Error('Batch size and yield are fixed after recording a portion');
      }

      const reserved = precision(batch.remaining - batch.unassigned);
      if (changed && proposed.servings < reserved) {
        throw new Error('Release reserved servings before reducing the batch size');
      }

      const data = {
        recipeId: batch.recipeId,
        name,
        multiplier: proposed.multiplier,
        servings: proposed.servings,
        cookedGrams: proposed.cookedGrams,
        cookedOn: proposed.cookedOn,
        note: proposed.note,
        ingredients: batch.ingredients,
      };
      if (data.multiplier !== batch.multiplier) {
        const ratio = data.multiplier / batch.multiplier;
        data.ingredients = rescaleIngredients(batch.ingredients, ratio);
      }

      const record = getRow(rows, id);
      await commitMealPrep([record], () => [prepareUpdate(record, 'batch', data)]);
      return {
        ...batch,
        ...data,
        ...(changed
          ? { remaining: data.servings, unassigned: precision(data.servings - reserved) }
          : {}),
      };
    });
  },

  async logPortion(input: MealPrepLogInput): Promise<MealPrepPortion> {
    const { portion, logs } = await database.write(() => writeLog(input));
    if (logs?.length) {
      publishNutritionChanges('MealPrep.logPortion', { updated: logs });
    }

    return portion;
  },

  async logReservation(input: MealPrepLogReservationInput): Promise<MealPrepPortion> {
    const id = operationKey(input.operationId);
    const { portion, logs } = await database.write(async (): Promise<LogWrite> => {
      const { rows, portions } = await loadLedger();
      requirePlanning(rows);
      const record = getRow(rows, input.reservationId);
      const entry = decode(record, 'reservation');
      if (!entry) {
        throw new Error('This meal is no longer planned');
      }

      const existing = existingPortion(portions, id, entry.batchId, 'logged', input.reservationId);
      if (existing) {
        return { portion: existing };
      }

      if (entry.status !== 'planned') {
        throw new Error('This planned meal is no longer available');
      }

      const mealType = input.mealType ?? entry.mealType;
      validateMealType(mealType);
      const quantity = input.servings ?? entry.servings;
      if (entry.batchId) {
        return writeLog({
          batchId: entry.batchId,
          reservationId: input.reservationId,
          operationId: id,
          quantity,
          unit: 'servings',
          date: input.date,
          consumedTime: input.consumedTime,
          mealType,
        });
      }

      if (!entry.recipeId) {
        throw new Error('This planned meal has no recipe');
      }

      const { recipe, ingredients } = await resolveRecipeSnapshot(entry.recipeId, 1);
      const snapshot: MealPrepBatchData = {
        recipeId: recipe.id,
        name: entry.name,
        multiplier: 1,
        servings:
          recipe.recipeServingsCount && recipe.recipeServingsCount > 0
            ? recipe.recipeServingsCount
            : 1,
        cookedOn: entry.date,
        ingredients,
      };
      const servings = positive(quantity, MAX_SERVINGS, 'portion amount');
      const consumed = timestamp(input.date, input.consumedTime);
      const groupId = mealPrepGroupId(id);
      const data: MealPrepPortionData = {
        reservationId: input.reservationId,
        kind: 'logged',
        servings,
        date: formatLocalCalendarDayIso(input.date),
        mealType,
        groupId,
        snapshot,
      };
      const logs = await preparePortionLogs(snapshot, servings, groupId, consumed, mealType);
      const linkedData = { ...data, logIds: logs.map((log) => log.id) };
      await commitMealPrep([record], () => [
        ...logs,
        prepareRecord('portion', linkedData, id),
        prepareUpdate(record, 'reservation', { ...entry, status: 'logged' }),
      ]);
      return { portion: { ...linkedData, id }, logs };
    });
    if (logs?.length) {
      publishNutritionChanges('MealPrep.logReservation', { updated: logs });
    }

    return portion;
  },

  async getLoggedPortion(operationId: string): Promise<MealPrepPortion | null> {
    const { portions, groups } = await loadLedger();
    return (
      portions.find(
        (event) =>
          event.id === operationId && event.groupId && groups.has(event.groupId) && !event.undone
      ) ?? null
    );
  },

  scaleLoggedPortion: adjustLoggedPortion,
  detachLoggedPortion: (operationId: string) => releasePortion(operationId, true),
  discardPortion: (input: MealPrepPortionInput) =>
    database.write(() => writeDiscard(input, 'discarded')),
  closeBatch: (batchId: string, operationId?: string) =>
    database.write(() =>
      writeDiscard({ batchId, quantity: 0, unit: 'servings', operationId }, 'closed')
    ),
  undoPortion: (operationId: string) => releasePortion(operationId),

  async saveCookPlan(input: MealPrepCookInput): Promise<MealPrepCookPlan> {
    const clean = cookInput(input);
    return database.write(async () => {
      const { rows } = await loadLedger();
      const existing = clean.id ? getRow(rows, clean.id) : undefined;
      if (existing && decode(existing, 'cook')?.status !== 'planned') {
        throw new Error('This cook plan cannot be changed');
      }

      const { recipe, ingredients } = await resolveRecipeSnapshot(clean.recipeId, clean.multiplier);
      const { id: _id, ...fields } = clean;
      const data = { ...fields, name: recipe.name, status: 'planned' as const, ingredients };
      let result: MealPrepRecord | undefined;
      await commitMealPrep(existing ? [existing] : [], async () => {
        result = await (existing
          ? prepareUpdate(existing, 'cook', data)
          : prepareRecord('cook', data));
        return [result];
      });
      if (!result) {
        throw new Error('Could not save this cook plan');
      }

      return { ...data, id: result.id };
    });
  },

  async cancelCookPlan(id: string): Promise<void> {
    return database.write(async () => {
      const { rows } = await loadLedger();
      const record = getRow(rows, id);
      const data = decode(record, 'cook');
      if (data?.status !== 'planned') {
        throw new Error('This cook plan is no longer scheduled');
      }

      await commitMealPrep([record], () => [
        prepareUpdate(record, 'cook', { ...data, status: 'cancelled' }),
      ]);
    });
  },

  async cookPlan(
    id: string,
    input: Pick<MealPrepBatchInput, 'servings' | 'cookedGrams' | 'cookedOn' | 'note'> & {
      multiplier?: number;
    }
  ): Promise<MealPrepBatch> {
    return database.write(async () => {
      const { rows, batches } = await loadLedger();
      const record = getRow(rows, id);
      const plan = decode(record, 'cook');
      if (plan?.status === 'cooked' && plan.batchId) {
        return getBatch(batches, plan.batchId);
      }

      if (plan?.status !== 'planned') {
        throw new Error('This cook plan is no longer scheduled');
      }

      const clean = batchInput({
        ...input,
        note: input.note ?? plan.note,
        recipeId: plan.recipeId,
        multiplier: input.multiplier ?? plan.multiplier,
      });
      const data = {
        ...clean,
        name: plan.name,
        ingredients:
          clean.multiplier === plan.multiplier
            ? plan.ingredients
            : rescaleIngredients(plan.ingredients, clean.multiplier / plan.multiplier),
      };
      const batch = await prepareRecord('batch', data);
      await commitMealPrep([record], () => [
        batch,
        prepareUpdate(record, 'cook', { ...plan, status: 'cooked', batchId: batch.id }),
      ]);
      return viewNewBatch(data, batch.id);
    });
  },

  async shoppingList(cookPlanIds?: readonly string[]): Promise<MealPrepShoppingItem[]> {
    const { rows } = await loadLedger();
    return groceryRows(recordsOf(rows, 'cook'), shoppingOverrides(rows), cookPlanIds);
  },

  async saveShoppingItem(input: MealPrepShoppingInput): Promise<void> {
    return database.write(async () => {
      const { rows } = await loadLedger();
      const id = input.id ?? randomUUID();
      const name = optionalText(input.name, 150);
      const key = shoppingOverrideKey(id, input.cookScope);
      const stored = rows.find((row) => {
        const override = decode(row, 'shopping');
        return override && shoppingOverrideKey(override.id, override.cookScope) === key;
      });
      const storedUnit = stored ? decode(stored, 'shopping')?.unit : undefined;
      const rawUnit = optionalText(input.unit, 30);
      const unit =
        normalizeShoppingUnit(input.unit) ??
        (storedUnit && rawUnit === storedUnit ? storedUnit : undefined);
      if (!name || !unit) {
        throw new Error('Enter the ingredient and its unit');
      }

      const plans = recordsOf(rows, 'cook');
      const baseline = groceryRows(plans, [], input.cookScope).find((item) => item.id === id);
      if (
        (input.cookScope || input.manual === false) &&
        (!baseline || shoppingOverrideKey(id, baseline.cookScope) !== key)
      ) {
        throw new Error('This shopping item has changed; reload the list before editing it');
      }

      const data: MealPrepShoppingOverride = {
        id,
        name,
        unit,
        quantity: positive(input.quantity, MAX_BATCH_GRAMS, 'shopping quantity'),
        sources: baseline?.sources ?? [],
        checked: input.checked ?? false,
        manual: !baseline,
        baseQuantity: baseline?.quantity,
        baseSourceIds: baseline?.cookScope ?? contributingCookIds(plans, id),
        ...(baseline?.cookScope ? { cookScope: baseline.cookScope } : {}),
      };
      await commitMealPrep(stored ? [stored] : [], () => [
        stored ? prepareUpdate(stored, 'shopping', data) : prepareRecord('shopping', data),
      ]);
    });
  },

  async deleteShoppingItem(id: string): Promise<void> {
    return database.write(async () => {
      const { rows } = await loadLedger();
      const stored = rows.find((row) => decode(row, 'shopping')?.id === id);
      if (!stored) {
        throw new Error('Only items you added can be removed');
      }

      const data = decode(stored, 'shopping');
      if (!data?.manual) {
        throw new Error('Edit the cook plan to remove this ingredient');
      }

      await database.batch(stored.prepareDestroyPermanently());
    });
  },

  async saveReservation(input: MealPrepReservationInput): Promise<MealPrepReservation> {
    const [result] = await saveReservations([input]);
    return result;
  },
  saveReservations,

  async saveSuggestedReservation(
    input: Omit<MealPrepReservationInput, 'id'>
  ): Promise<MealPrepReservation> {
    const [result] = await saveReservations([input], { requireOpenSlot: true });
    return result;
  },

  async skipReservation(id: string): Promise<void> {
    return database.write(async () => {
      const { rows } = await loadLedger();
      const record = getRow(rows, id);
      const data = decode(record, 'reservation');
      if (data?.status !== 'planned') {
        throw new Error('This meal is no longer planned');
      }

      await commitMealPrep([record], () => [
        prepareUpdate(record, 'reservation', { ...data, status: 'skipped' }),
      ]);
    });
  },
  previewBudgets,
  async saveBudgets(input: MealPrepBudgetInput): Promise<MealPrepBudget> {
    const clean = budgetInput(input);
    const preview = await previewBudgets(clean);
    return database.write(async () => {
      const { rows } = await loadLedger();
      requirePlanning(rows);
      const existing = rows.find((row) => decode(row, 'budget')?.date === clean.date);
      await commitMealPrep(existing ? [existing] : [], () => [
        existing ? prepareUpdate(existing, 'budget', clean) : prepareRecord('budget', clean),
      ]);
      return preview;
    });
  },
  async importReservations(items: readonly MealPrepImportItem[]): Promise<MealPrepReservation[]> {
    return database.write(async () => {
      const foods = await fetchMapByIds<Meal>(
        'meals',
        'id',
        items.map((item) => item.recipeId)
      );
      if (items.some((item) => !foods.has(item.recipeId) || foods.get(item.recipeId)?.deletedAt)) {
        throw new Error('The saved meal recipe no longer exists');
      }

      const prepared = await prepareMealPrepImport(items);
      await database.batch(...prepared);
      return recordsOf(prepared, 'reservation');
    });
  },
};

function shoppingOverrides(rows: readonly MealPrepRecord[]): MealPrepShoppingOverride[] {
  return rows.flatMap((row) => {
    const data = decode(row, 'shopping');
    return data ? [data] : [];
  });
}

function rescaleIngredients(
  ingredients: readonly MealPrepIngredient[],
  ratio: number
): MealPrepIngredient[] {
  return ingredients.map((line) => ({
    ...line,
    grams: positive(line.grams * ratio, MAX_BATCH_GRAMS, 'ingredient amount'),
    nutrients: scaleMealNutrients(line.nutrients, ratio),
    micros: Object.fromEntries(
      Object.entries(line.micros).flatMap(([key, value]) =>
        typeof value === 'number' ? [[key, value * ratio]] : []
      )
    ),
  }));
}
