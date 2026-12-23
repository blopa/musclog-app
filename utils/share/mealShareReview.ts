import { randomUUID } from 'expo-crypto';

import type { MicrosData } from '@/database/models/Food';
import type { VolumeEntry } from '@/utils/foodVolume';
import type { MealPlanNutritionPer100g } from '@/utils/mealPlanContract';
import type {
  MealShareEnvelope,
  MealShareIngredient,
  ShareNutrients,
  ShareRow,
} from '@/utils/share/shareEnvelope';

type Records = Record<string, ShareRow[]>;

export interface MealShareReviewRow {
  id: string;
  kind: 'food' | 'recipe';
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

export interface MealShareReview {
  name: string;
  description?: string;
  hasImage: boolean;
  totals: ShareNutrients;
  rows: MealShareReviewRow[];
}

export type MealShareDraftFood =
  { kind: 'received' } | { kind: 'local'; foodId: string } | { kind: 'custom' };

export interface MealShareDraft {
  name: string;
  grams: number;
  nutritionPer100g: MealPlanNutritionPer100g;
  microsPer100g?: MicrosData;
  volume?: VolumeEntry;
  food: MealShareDraftFood;
}

export type MealShareChange =
  | { type: 'rename'; name: string }
  | { type: 'remove'; rowId: string }
  | { type: 'update'; rowId: string; draft: MealShareDraft };

export interface MealShareEdit {
  envelope: MealShareEnvelope;
  localFoodIds: string[];
}

const NUTRIENT_KEYS = ['calories', 'protein', 'carbs', 'fat', 'fiber'] as const;
const IDENTITY_COLUMNS = [
  'barcode',
  'external_id',
  'nutriscore',
  'ecoscore',
  'nova_group',
] as const;
const GRAMS_EPSILON = 1e-6;

const num = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : 0);
const text = (value: unknown) => (typeof value === 'string' && value ? value : undefined);
const byId = (rows: ShareRow[] | undefined) =>
  new Map((rows ?? []).map((row) => [String(row.id), row]));

function readMicros(value: unknown): MicrosData | undefined {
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

function per100g(food: ShareRow): MealPlanNutritionPer100g {
  return {
    calories: num(food.calories),
    protein: num(food.protein),
    carbs: num(food.carbs),
    fat: num(food.fat),
    fiber: num(food.fiber),
  };
}

function nutrientsFor(
  food: ShareRow,
  unit: MealShareIngredient['unit'],
  amount: number,
  grams: number | undefined
): ShareNutrients {
  const factor = unit === 'serving' ? amount : (grams ?? 0) / 100;
  const basis = per100g(food);

  return {
    calories: basis.calories * factor,
    protein: basis.protein * factor,
    carbs: basis.carbs * factor,
    fat: basis.fat * factor,
    fiber: basis.fiber * factor,
  };
}

function foodRowToReview(
  row: ShareRow,
  foods: Map<string, ShareRow>,
  portions: Map<string, ShareRow>
): MealShareReviewRow | undefined {
  const food = foods.get(String(row.food_id));
  if (!food) {
    return undefined;
  }

  const portion = text(row.portion_id) ? portions.get(String(row.portion_id)) : undefined;
  let unit: MealShareIngredient['unit'] = 'g';
  if (food.nutrition_basis === 'per_serving') {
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

  const editable = grams !== undefined && grams > 0;

  return {
    id: String(row.id),
    kind: 'food',
    name: text(food.name) ?? '',
    unit,
    amount,
    ...(unit === 'portion' && text(portion?.name) ? { portionName: text(portion?.name) } : {}),
    ...(grams === undefined ? {} : { grams }),
    calories: nutrientsFor(food, unit, amount, grams).calories,
    ...(editable
      ? { nutritionPer100g: per100g(food), microsPer100g: readMicros(food.micros_json) }
      : {}),
    editable,
  };
}

export function reviewMealFromShare(envelope: MealShareEnvelope): MealShareReview {
  const { records, rootId, summary } = envelope;
  const foods = byId(records.foods);
  const portions = byId(records.food_portions);
  const meals = byId(records.meals);
  const foodRows = (records.meal_foods ?? [])
    .filter((row) => row.meal_id === rootId)
    .flatMap((row) => foodRowToReview(row, foods, portions) ?? []);
  const recipeRows = (records.meal_subrecipes ?? [])
    .filter((row) => row.meal_id === rootId)
    .map((row, index): MealShareReviewRow => {
      const amount = num(row.amount_g);

      return {
        id: String(row.id),
        kind: 'recipe',
        name: text(meals.get(String(row.subrecipe_meal_id))?.name) ?? '',
        unit: 'g',
        amount,
        grams: amount,
        calories: summary.ingredients[foodRows.length + index]?.calories ?? 0,
        editable: false,
      };
    });

  return {
    name: summary.name,
    description: summary.description,
    hasImage: summary.hasImage,
    totals: summary.totals,
    rows: [...foodRows, ...recipeRows],
  };
}

function ingredientLine(row: MealShareReviewRow): MealShareIngredient {
  return {
    name: row.name,
    amount: row.amount,
    unit: row.unit,
    calories: row.calories,
    ...(row.portionName ? { portionName: row.portionName } : {}),
  };
}

function withoutUnreferencedFoods(records: Records): Records {
  const referenced = new Set((records.meal_foods ?? []).map((row) => String(row.food_id)));
  const removed = new Set(
    (records.foods ?? []).map((food) => String(food.id)).filter((id) => !referenced.has(id))
  );
  if (removed.size === 0) {
    return records;
  }

  const droppedPortions = new Set(
    (records.food_portions ?? [])
      .filter((portion) => portion.owner_type === 'food' && removed.has(String(portion.owner_id)))
      .map((portion) => String(portion.id))
  );

  return {
    ...records,
    foods: (records.foods ?? []).filter((food) => !removed.has(String(food.id))),
    food_food_portions: (records.food_food_portions ?? []).filter(
      (link) =>
        !removed.has(String(link.food_id)) && !droppedPortions.has(String(link.food_portion_id))
    ),
    food_portions: (records.food_portions ?? []).filter(
      (portion) => !droppedPortions.has(String(portion.id))
    ),
    meal_food_portions: (records.meal_food_portions ?? []).filter(
      (link) => !droppedPortions.has(String(link.food_portion_id))
    ),
  };
}

function rebuiltEnvelope(
  envelope: MealShareEnvelope,
  records: Records,
  previous: MealShareReview,
  totalsDelta: ShareNutrients,
  name = envelope.summary.name
): MealShareEnvelope {
  const pruned = withoutUnreferencedFoods(records);
  const draft: MealShareEnvelope = { ...envelope, records: pruned };
  const { rows } = reviewMealFromShare({
    ...draft,
    summary: { ...envelope.summary, ingredients: [] },
  });
  const recipes = previous.rows.filter((row) => row.kind === 'recipe');
  const foodLines = rows.filter((row) => row.kind === 'food').map(ingredientLine);
  const totals = { ...envelope.summary.totals };
  for (const key of NUTRIENT_KEYS) {
    totals[key] = Math.max(0, totals[key] + totalsDelta[key]);
  }

  return {
    ...draft,
    summary: {
      ...envelope.summary,
      name,
      totals,
      ingredients: [...foodLines, ...recipes.map(ingredientLine)],
    },
  };
}

const NO_DELTA: ShareNutrients = { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };

function delta(next: ShareNutrients, previous: ShareNutrients): ShareNutrients {
  return {
    calories: next.calories - previous.calories,
    protein: next.protein - previous.protein,
    carbs: next.carbs - previous.carbs,
    fat: next.fat - previous.fat,
    fiber: next.fiber - previous.fiber,
  };
}

function rowNutrients(row: MealShareReviewRow, records: Records): ShareNutrients {
  const mealFood = (records.meal_foods ?? []).find((candidate) => String(candidate.id) === row.id);
  const food = mealFood ? byId(records.foods).get(String(mealFood.food_id)) : undefined;

  return food ? nutrientsFor(food, row.unit, row.amount, row.grams) : NO_DELTA;
}

function updatedFoodRows(
  records: Records,
  mealFood: ShareRow,
  draft: MealShareDraft
): { foods: ShareRow[]; foodId: string; picked?: string } {
  const foods = records.foods ?? [];
  const current = String(mealFood.food_id);

  if (draft.food.kind === 'local') {
    const { foodId } = draft.food;
    const stub: ShareRow = {
      id: foodId,
      name: draft.name,
      nutrition_basis: 'per_100g',
      ...draft.nutritionPer100g,
    };

    return {
      foods: foods.some((food) => food.id === foodId) ? foods : [...foods, stub],
      foodId,
      picked: foodId,
    };
  }

  if (draft.food.kind === 'custom') {
    const original = foods.find((food) => food.id === current) ?? {};
    const clone: ShareRow = {
      ...original,
      ...draft.nutritionPer100g,
      id: randomUUID(),
      name: draft.name,
      ...(draft.microsPer100g === undefined
        ? {}
        : { micros_json: JSON.stringify(draft.microsPer100g) }),
    };
    for (const column of IDENTITY_COLUMNS) {
      delete clone[column];
    }

    return { foods: [...foods, clone], foodId: String(clone.id) };
  }

  return { foods, foodId: current };
}

function updateIngredient(
  envelope: MealShareEnvelope,
  rowId: string,
  draft: MealShareDraft
): MealShareEdit {
  const previous = reviewMealFromShare(envelope);
  const row = previous.rows.find((candidate) => candidate.id === rowId);
  const mealFoods = envelope.records.meal_foods ?? [];
  const index = mealFoods.findIndex((candidate) => String(candidate.id) === rowId);
  if (!row || !row.editable || row.kind !== 'food' || index < 0) {
    return { envelope, localFoodIds: [] };
  }

  const mealFood = mealFoods[index];
  const { foods, foodId, picked } = updatedFoodRows(envelope.records, mealFood, draft);
  const keepsAmount =
    draft.food.kind === 'received' && Math.abs((row.grams ?? 0) - draft.grams) < GRAMS_EPSILON;
  const next: ShareRow = { ...mealFood, food_id: foodId };
  if (!keepsAmount) {
    next.amount = draft.grams;
    delete next.portion_id;
  }

  if (draft.food.kind !== 'received') {
    delete next.portion_id;
  }

  const volume = draft.volume;
  if (volume?.enteredUnit !== undefined && volume.enteredAmount !== undefined) {
    next.entered_unit = volume.enteredUnit;
    next.entered_amount = volume.enteredAmount;
  } else if (!keepsAmount) {
    delete next.entered_unit;
    delete next.entered_amount;
  }

  const records: Records = {
    ...envelope.records,
    foods,
    meal_foods: mealFoods.map((candidate, position) => (position === index ? next : candidate)),
  };
  const after = reviewMealFromShare({
    ...envelope,
    records,
    summary: { ...envelope.summary, ingredients: [] },
  }).rows.find((candidate) => candidate.id === rowId);
  const totalsDelta = after
    ? delta(rowNutrients(after, records), rowNutrients(row, envelope.records))
    : NO_DELTA;

  return {
    envelope: rebuiltEnvelope(envelope, records, previous, totalsDelta),
    localFoodIds: picked ? [picked] : [],
  };
}

function removeIngredient(envelope: MealShareEnvelope, rowId: string): MealShareEdit {
  const previous = reviewMealFromShare(envelope);
  const row = previous.rows.find((candidate) => candidate.id === rowId);
  if (!row || row.kind !== 'food' || previous.rows.length < 2) {
    return { envelope, localFoodIds: [] };
  }

  const records: Records = {
    ...envelope.records,
    meal_foods: (envelope.records.meal_foods ?? []).filter(
      (candidate) => String(candidate.id) !== rowId
    ),
  };
  const removed = rowNutrients(row, envelope.records);

  return {
    envelope: rebuiltEnvelope(envelope, records, previous, delta(NO_DELTA, removed)),
    localFoodIds: [],
  };
}

function renameMeal(envelope: MealShareEnvelope, name: string): MealShareEdit {
  const trimmed = name.trim();
  if (!trimmed || trimmed === envelope.summary.name) {
    return { envelope, localFoodIds: [] };
  }

  return {
    envelope: {
      ...envelope,
      records: {
        ...envelope.records,
        meals: (envelope.records.meals ?? []).map((meal) =>
          meal.id === envelope.rootId ? { ...meal, name: trimmed } : meal
        ),
      },
      summary: { ...envelope.summary, name: trimmed },
    },
    localFoodIds: [],
  };
}

export function editMealShare(envelope: MealShareEnvelope, change: MealShareChange): MealShareEdit {
  switch (change.type) {
    case 'rename':
      return renameMeal(envelope, change.name);

    case 'remove':
      return removeIngredient(envelope, change.rowId);

    case 'update':
      return updateIngredient(envelope, change.rowId, change.draft);
  }
}
