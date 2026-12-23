import { randomUUID } from 'expo-crypto';

import type { MicrosData } from '@/database/models/Food';
import type { VolumeEntry } from '@/utils/foodVolume';
import type { MealPlanNutritionPer100g } from '@/utils/mealPlanContract';
import type { MealShareIngredient, ShareNutrients, ShareRow } from '@/utils/share/shareEnvelope';

export type ShareRecords = Record<string, ShareRow[]>;

export type ShareDraftFood =
  { kind: 'received' } | { kind: 'local'; foodId: string } | { kind: 'custom' };

export interface ShareFoodDraft {
  name: string;
  grams: number;
  nutritionPer100g: MealPlanNutritionPer100g;
  microsPer100g?: MicrosData;
  volume?: VolumeEntry;
  food: ShareDraftFood;
}

export interface ShareReviewRow {
  id: string;
  name: string;
  unit: MealShareIngredient['unit'];
  amount: number;
  portionName?: string;
  grams?: number;
  calories: number;
  nutritionPer100g?: MealPlanNutritionPer100g;
  microsPer100g?: MicrosData;
  editable: boolean;
}

export const NUTRIENT_KEYS = ['calories', 'protein', 'carbs', 'fat', 'fiber'] as const;
export const GRAMS_EPSILON = 1e-6;

export interface ResolvedShareRowAmount {
  unit: MealShareIngredient['unit'];
  amount: number;
  portionName?: string;
  grams?: number;
  editable: boolean;
  scaleFactor: number;
}

export interface ApplyShareFoodDraftResult {
  row: ShareRow;
  foods: ShareRow[];
  picked?: string;
}

export const NO_NUTRIENTS: ShareNutrients = {
  calories: 0,
  protein: 0,
  carbs: 0,
  fat: 0,
  fiber: 0,
};

const IDENTITY_COLUMNS = [
  'barcode',
  'external_id',
  'nutriscore',
  'ecoscore',
  'nova_group',
] as const;

export const num = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) ? value : 0;

export const text = (value: unknown) => (typeof value === 'string' && value ? value : undefined);

export const byId = (rows: ShareRow[] | undefined) =>
  new Map((rows ?? []).map((row) => [String(row.id), row]));

export function readMicros(value: unknown): MicrosData | undefined {
  if (typeof value !== 'string' || !value) {
    return undefined;
  }

  try {
    const parsed: unknown = JSON.parse(value);

    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
      ? (parsed as MicrosData)
      : undefined;
  } catch {
    return undefined;
  }
}

export function per100g(food: ShareRow): MealPlanNutritionPer100g {
  return {
    calories: num(food.calories),
    protein: num(food.protein),
    carbs: num(food.carbs),
    fat: num(food.fat),
    fiber: num(food.fiber),
  };
}

export function scaledNutrients(basis: ShareNutrients, factor: number): ShareNutrients {
  return {
    calories: basis.calories * factor,
    protein: basis.protein * factor,
    carbs: basis.carbs * factor,
    fat: basis.fat * factor,
    fiber: basis.fiber * factor,
  };
}

export function localFoodStub(
  foodId: string,
  name: string,
  nutrients: ShareNutrients,
  basis: 'per_100g' | 'per_serving' = 'per_100g'
): ShareRow {
  return { id: foodId, name, nutrition_basis: basis, ...nutrients };
}

/** An edited food drops what identifies the original, or importing would reuse the unedited one. */
export function editedFoodRow(
  original: ShareRow,
  edited: { name: string; nutrients: ShareNutrients; micros?: MicrosData }
): ShareRow {
  const row: ShareRow = {
    ...original,
    ...edited.nutrients,
    name: edited.name,
    ...(edited.micros === undefined ? {} : { micros_json: JSON.stringify(edited.micros) }),
  };
  for (const column of IDENTITY_COLUMNS) {
    delete row[column];
  }

  return row;
}

export function customFoodCopy(
  original: ShareRow | undefined,
  edited: { name: string; nutrients: ShareNutrients; micros?: MicrosData }
): ShareRow {
  return {
    ...editedFoodRow({ ...original, id: randomUUID() }, edited),
    nutrition_basis: 'per_100g',
  };
}

export function resolveShareRowAmount(
  row: ShareRow,
  portions: Map<string, ShareRow>,
  nutritionBasis: unknown
): ResolvedShareRowAmount {
  const portion = text(row.portion_id) ? portions.get(String(row.portion_id)) : undefined;
  let unit: MealShareIngredient['unit'] = 'g';
  if (nutritionBasis === 'per_serving') {
    unit = 'serving';
  } else if (portion) {
    unit = 'portion';
  }

  const amount = num(row.amount);
  let grams: number | undefined;
  if (unit === 'g') {
    grams = amount;
  } else if (unit === 'portion') {
    grams = amount * num(portion?.gram_weight);
  }

  const portionName = unit === 'portion' ? text(portion?.name) : undefined;
  const editable = grams !== undefined && grams > 0;
  const scaleFactor = unit === 'serving' ? amount : (grams ?? 0) / 100;

  return {
    unit,
    amount,
    ...(portionName ? { portionName } : {}),
    ...(grams === undefined ? {} : { grams }),
    editable,
    scaleFactor,
  };
}

export function applyShareFoodDraft(
  records: ShareRecords,
  row: ShareRow,
  draft: ShareFoodDraft,
  previousGrams: number,
  buildRow?: (base: ShareRow, draft: ShareFoodDraft) => ShareRow
): ApplyShareFoodDraftResult {
  const foods = records.foods ?? [];
  const keepsAmount =
    draft.food.kind === 'received' && Math.abs(previousGrams - draft.grams) < GRAMS_EPSILON;
  const next: ShareRow = buildRow ? buildRow(row, draft) : { ...row };
  if (!keepsAmount) {
    next.amount = draft.grams;
    delete next.portion_id;
    delete next.entered_unit;
    delete next.entered_amount;
  }

  const volume = draft.volume;
  if (volume?.enteredUnit !== undefined && volume.enteredAmount !== undefined) {
    next.entered_unit = volume.enteredUnit;
    next.entered_amount = volume.enteredAmount;
  }

  if (draft.food.kind === 'local') {
    const { foodId } = draft.food;
    next.food_id = foodId;

    return {
      row: next,
      foods: foods.some((food) => food.id === foodId)
        ? foods
        : [...foods, localFoodStub(foodId, draft.name, draft.nutritionPer100g)],
      picked: foodId,
    };
  }

  if (draft.food.kind === 'custom') {
    const copy = customFoodCopy(
      foods.find((food) => food.id === row.food_id),
      { name: draft.name, nutrients: draft.nutritionPer100g, micros: draft.microsPer100g }
    );
    next.food_id = String(copy.id);

    return { row: next, foods: [...foods, copy] };
  }

  return { row: next, foods };
}

export function withoutUnreferencedFoods(
  records: ShareRecords,
  referencedFoodIds: ReadonlySet<string>
): ShareRecords {
  const removed = new Set(
    (records.foods ?? []).map((food) => String(food.id)).filter((id) => !referencedFoodIds.has(id))
  );
  if (removed.size === 0) {
    return records;
  }

  const droppedPortions = new Set(
    (records.food_portions ?? [])
      .filter((portion) => portion.owner_type === 'food' && removed.has(String(portion.owner_id)))
      .map((portion) => String(portion.id))
  );
  const pruned: ShareRecords = {
    ...records,
    foods: (records.foods ?? []).filter((food) => !removed.has(String(food.id))),
  };
  if (records.food_food_portions) {
    pruned.food_food_portions = records.food_food_portions.filter(
      (link) =>
        !removed.has(String(link.food_id)) && !droppedPortions.has(String(link.food_portion_id))
    );
  }

  if (records.food_portions) {
    pruned.food_portions = records.food_portions.filter(
      (portion) => !droppedPortions.has(String(portion.id))
    );
  }

  if (records.meal_food_portions) {
    pruned.meal_food_portions = records.meal_food_portions.filter(
      (link) => !droppedPortions.has(String(link.food_portion_id))
    );
  }

  return pruned;
}
