import type { MealType } from '@/database/models/NutritionLog';
import { inferCaloriesFromMacrosPer100g } from '@/utils/inferCaloriesFromMacros';
import type {
  MealShareIngredient,
  NutritionDayShareEntry,
  NutritionDayShareEnvelope,
  ShareNutrients,
  ShareRow,
} from '@/utils/share/shareEnvelope';
import {
  byId,
  customFoodCopy,
  localFoodStub,
  NO_NUTRIENTS,
  num,
  NUTRIENT_KEYS,
  readMicros,
  scaledNutrients,
  type ShareFoodDraft,
  type ShareRecords,
  type ShareReviewRow,
  text,
  withoutUnreferencedFoods,
} from '@/utils/share/shareReviewFoods';

export interface DayShareReviewRow extends ShareReviewRow {
  mealType: MealType;
  groupId?: string;
  mealName?: string;
  nutrients: ShareNutrients;
}

export interface DayShareReviewBlock {
  key: string;
  mealType: MealType;
  mealName?: string;
  rows: DayShareReviewRow[];
}

export interface DayShareReview {
  dayKey: string;
  timesUnknown: boolean;
  totals: ShareNutrients;
  rows: DayShareReviewRow[];
  blocks: DayShareReviewBlock[];
}

export type DayShareChange =
  { type: 'remove'; rowId: string } | { type: 'update'; rowId: string; draft: ShareFoodDraft };

export interface DayShareEdit {
  envelope: NutritionDayShareEnvelope;
  localFoodIds: string[];
}

const MEAL_ORDER: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack', 'other'];
const GRAMS_EPSILON = 1e-6;

function mealTypeOf(value: unknown): MealType {
  return MEAL_ORDER.find((type) => type === value) ?? 'other';
}

function loggedBasis(log: ShareRow): ShareNutrients {
  const basis = {
    calories: num(log.logged_calories),
    protein: num(log.logged_protein),
    carbs: num(log.logged_carbs),
    fat: num(log.logged_fat),
    fiber: num(log.logged_fiber),
  };
  const alcohol = readMicros(log.logged_micros_json)?.alcohol ?? 0;
  if (basis.calories !== 0 || alcohol <= 0 || log.snapshot_basis === 'per_serving') {
    return basis;
  }

  return {
    ...basis,
    calories: inferCaloriesFromMacrosPer100g(
      basis.protein,
      basis.carbs,
      basis.fat,
      basis.fiber,
      alcohol
    ),
  };
}

function rowFromLog(
  log: ShareRow,
  foods: Map<string, ShareRow>,
  portions: Map<string, ShareRow>
): DayShareReviewRow {
  const food = foods.get(String(log.food_id));
  const portion = text(log.portion_id) ? portions.get(String(log.portion_id)) : undefined;
  let unit: MealShareIngredient['unit'] = 'g';
  if ((log.snapshot_basis ?? food?.nutrition_basis) === 'per_serving') {
    unit = 'serving';
  } else if (portion) {
    unit = 'portion';
  }

  const amount = num(log.amount);
  let grams: number | undefined;
  if (unit === 'g') {
    grams = amount;
  } else if (unit === 'portion') {
    grams = amount * num(portion?.gram_weight);
  }

  const basis = loggedBasis(log);
  const editable = grams !== undefined && grams > 0;
  const nutrients = scaledNutrients(basis, unit === 'serving' ? amount : (grams ?? 0) / 100);
  const groupId = text(log.group_id);

  return {
    id: String(log.id),
    name: text(log.logged_food_name) ?? text(food?.name) ?? '',
    mealType: mealTypeOf(log.type),
    ...(groupId ? { groupId } : {}),
    ...(text(log.logged_meal_name) ? { mealName: text(log.logged_meal_name) } : {}),
    unit,
    amount,
    ...(unit === 'portion' && text(portion?.name) ? { portionName: text(portion?.name) } : {}),
    ...(grams === undefined ? {} : { grams }),
    nutrients,
    calories: nutrients.calories,
    ...(editable
      ? { nutritionPer100g: basis, microsPer100g: readMicros(log.logged_micros_json) }
      : {}),
    editable,
  };
}

function blocksFor(rows: DayShareReviewRow[]): DayShareReviewBlock[] {
  return MEAL_ORDER.flatMap((mealType) => {
    const blocks = new Map<string, DayShareReviewBlock>();
    for (const row of rows) {
      if (row.mealType !== mealType) {
        continue;
      }

      const key = `${mealType}:${row.groupId ?? ''}`;
      const block = blocks.get(key);
      if (block) {
        block.rows.push(row);
        block.mealName ??= row.groupId ? row.mealName : undefined;
      } else {
        blocks.set(key, {
          key,
          mealType,
          ...(row.groupId && row.mealName ? { mealName: row.mealName } : {}),
          rows: [row],
        });
      }
    }

    return [...blocks.values()].sort(
      (first, second) => Number(!first.rows[0].groupId) - Number(!second.rows[0].groupId)
    );
  });
}

function reviewRows(records: ShareRecords): DayShareReviewRow[] {
  const foods = byId(records.foods);
  const portions = byId(records.food_portions);

  return (records.nutrition_logs ?? []).map((log) => rowFromLog(log, foods, portions));
}

function totalsOf(rows: DayShareReviewRow[]): ShareNutrients {
  const totals = { ...NO_NUTRIENTS };
  for (const row of rows) {
    for (const key of NUTRIENT_KEYS) {
      totals[key] += row.nutrients[key];
    }
  }

  return totals;
}

export function reviewDayFromShare(envelope: NutritionDayShareEnvelope): DayShareReview {
  const rows = reviewRows(envelope.records);

  return {
    dayKey: envelope.summary.dayKey,
    timesUnknown: Boolean(envelope.summary.timesUnknown),
    totals: totalsOf(rows),
    rows,
    blocks: blocksFor(rows),
  };
}

function summaryEntry(row: DayShareReviewRow): NutritionDayShareEntry {
  return {
    name: row.name,
    amount: row.amount,
    unit: row.unit,
    calories: row.calories,
    mealType: row.mealType,
    ...(row.portionName ? { portionName: row.portionName } : {}),
  };
}

function rebuilt(
  envelope: NutritionDayShareEnvelope,
  records: ShareRecords
): NutritionDayShareEnvelope {
  const pruned = withoutUnreferencedFoods(
    records,
    new Set((records.nutrition_logs ?? []).map((log) => String(log.food_id)))
  );
  const rows = reviewRows(pruned);

  return {
    ...envelope,
    records: pruned,
    summary: { ...envelope.summary, entries: rows.map(summaryEntry), totals: totalsOf(rows) },
  };
}

function setOrDelete(row: ShareRow, column: string, value: unknown) {
  if (value === undefined) {
    delete row[column];
  } else {
    row[column] = value;
  }
}

function withSnapshot(log: ShareRow, draft: ShareFoodDraft): ShareRow {
  const next: ShareRow = {
    ...log,
    logged_food_name: draft.name,
    logged_calories: draft.nutritionPer100g.calories,
    logged_protein: draft.nutritionPer100g.protein,
    logged_carbs: draft.nutritionPer100g.carbs,
    logged_fat: draft.nutritionPer100g.fat,
    logged_fiber: draft.nutritionPer100g.fiber,
    snapshot_basis: 'per_100g',
  };
  setOrDelete(
    next,
    'logged_micros_json',
    draft.microsPer100g === undefined ? undefined : JSON.stringify(draft.microsPer100g)
  );
  delete next.logged_nutriscore;
  delete next.logged_ecoscore;
  delete next.logged_nova_group;

  return next;
}

function updatedLog(
  records: ShareRecords,
  log: ShareRow,
  draft: ShareFoodDraft,
  previousGrams: number
): { log: ShareRow; foods: ShareRow[]; picked?: string } {
  const foods = records.foods ?? [];
  const received = draft.food.kind === 'received';
  const keepsAmount = received && Math.abs(previousGrams - draft.grams) < GRAMS_EPSILON;
  let next: ShareRow = received ? { ...log } : withSnapshot(log, draft);
  if (!keepsAmount) {
    next.amount = draft.grams;
    delete next.portion_id;
    delete next.entered_unit;
    delete next.entered_amount;
  }

  const volume = draft.volume;
  if (volume?.enteredUnit !== undefined && volume.enteredAmount !== undefined) {
    next = { ...next, entered_unit: volume.enteredUnit, entered_amount: volume.enteredAmount };
  }

  if (draft.food.kind === 'local') {
    const { foodId } = draft.food;
    next.food_id = foodId;

    return {
      log: next,
      foods: foods.some((food) => food.id === foodId)
        ? foods
        : [...foods, localFoodStub(foodId, draft.name, draft.nutritionPer100g)],
      picked: foodId,
    };
  }

  if (draft.food.kind === 'custom') {
    const copy = customFoodCopy(
      foods.find((food) => food.id === log.food_id),
      { name: draft.name, nutrients: draft.nutritionPer100g, micros: draft.microsPer100g }
    );
    next.food_id = String(copy.id);

    return { log: next, foods: [...foods, { ...copy, nutrition_basis: 'per_100g' }] };
  }

  return { log: next, foods };
}

export function editDayShare(
  envelope: NutritionDayShareEnvelope,
  change: DayShareChange
): DayShareEdit {
  const unchanged = { envelope, localFoodIds: [] };
  const logs = envelope.records.nutrition_logs ?? [];
  const index = logs.findIndex((log) => String(log.id) === change.rowId);
  if (index < 0) {
    return unchanged;
  }

  if (change.type === 'remove') {
    if (logs.length < 2) {
      return unchanged;
    }

    return {
      envelope: rebuilt(envelope, {
        ...envelope.records,
        nutrition_logs: logs.filter((_, position) => position !== index),
      }),
      localFoodIds: [],
    };
  }

  const row = reviewRows(envelope.records)[index];
  if (!row.editable) {
    return unchanged;
  }

  const { log, foods, picked } = updatedLog(
    envelope.records,
    logs[index],
    change.draft,
    row.grams ?? 0
  );

  return {
    envelope: rebuilt(envelope, {
      ...envelope.records,
      foods,
      nutrition_logs: logs.map((candidate, position) => (position === index ? log : candidate)),
    }),
    localFoodIds: picked ? [picked] : [],
  };
}
