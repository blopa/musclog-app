import type {
  MealShareEnvelope,
  MealShareIngredient,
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
  per100g,
  readMicros,
  scaledNutrients,
  type ShareFoodDraft,
  type ShareRecords,
  type ShareReviewRow,
  text,
  withoutUnreferencedFoods,
} from '@/utils/share/shareReviewFoods';

export interface MealShareReviewRow extends ShareReviewRow {
  kind: 'food' | 'recipe';
}

export interface MealShareReview {
  name: string;
  description?: string;
  hasImage: boolean;
  totals: ShareNutrients;
  rows: MealShareReviewRow[];
}

export type MealShareChange =
  | { type: 'rename'; name: string }
  | { type: 'remove'; rowId: string }
  | { type: 'update'; rowId: string; draft: ShareFoodDraft };

export interface MealShareEdit {
  envelope: MealShareEnvelope;
  localFoodIds: string[];
}

const GRAMS_EPSILON = 1e-6;

function nutrientsFor(
  food: ShareRow,
  unit: MealShareIngredient['unit'],
  amount: number,
  grams: number | undefined
): ShareNutrients {
  return scaledNutrients(per100g(food), unit === 'serving' ? amount : (grams ?? 0) / 100);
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

function rebuiltEnvelope(
  envelope: MealShareEnvelope,
  records: ShareRecords,
  previous: MealShareReview,
  totalsDelta: ShareNutrients,
  name = envelope.summary.name
): MealShareEnvelope {
  const pruned = withoutUnreferencedFoods(
    records,
    new Set((records.meal_foods ?? []).map((row) => String(row.food_id)))
  );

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

function delta(next: ShareNutrients, previous: ShareNutrients): ShareNutrients {
  return {
    calories: next.calories - previous.calories,
    protein: next.protein - previous.protein,
    carbs: next.carbs - previous.carbs,
    fat: next.fat - previous.fat,
    fiber: next.fiber - previous.fiber,
  };
}

function rowNutrients(row: MealShareReviewRow, records: ShareRecords): ShareNutrients {
  const mealFood = (records.meal_foods ?? []).find((candidate) => String(candidate.id) === row.id);
  const food = mealFood ? byId(records.foods).get(String(mealFood.food_id)) : undefined;

  return food ? nutrientsFor(food, row.unit, row.amount, row.grams) : NO_NUTRIENTS;
}

function updatedFoodRows(
  records: ShareRecords,
  mealFood: ShareRow,
  draft: ShareFoodDraft
): { foods: ShareRow[]; foodId: string; picked?: string } {
  const foods = records.foods ?? [];
  const current = String(mealFood.food_id);

  if (draft.food.kind === 'local') {
    const { foodId } = draft.food;
    const stub = localFoodStub(foodId, draft.name, draft.nutritionPer100g);

    return {
      foods: foods.some((food) => food.id === foodId) ? foods : [...foods, stub],
      foodId,
      picked: foodId,
    };
  }

  if (draft.food.kind === 'custom') {
    const copy = customFoodCopy(
      foods.find((food) => food.id === current),
      { name: draft.name, nutrients: draft.nutritionPer100g, micros: draft.microsPer100g }
    );

    return { foods: [...foods, copy], foodId: String(copy.id) };
  }

  return { foods, foodId: current };
}

function updateIngredient(
  envelope: MealShareEnvelope,
  rowId: string,
  draft: ShareFoodDraft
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

  const records: ShareRecords = {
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
    : NO_NUTRIENTS;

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

  const records: ShareRecords = {
    ...envelope.records,
    meal_foods: (envelope.records.meal_foods ?? []).filter(
      (candidate) => String(candidate.id) !== rowId
    ),
  };
  const removed = rowNutrients(row, envelope.records);

  return {
    envelope: rebuiltEnvelope(envelope, records, previous, delta(NO_NUTRIENTS, removed)),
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
