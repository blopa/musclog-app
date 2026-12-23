import type {
  MealShareEnvelope,
  MealShareIngredient,
  ShareNutrients,
  ShareRow,
} from '@/utils/share/shareEnvelope';
import {
  applyShareFoodDraft,
  byId,
  NO_NUTRIENTS,
  num,
  NUTRIENT_KEYS,
  per100g,
  readMicros,
  resolveShareRowAmount,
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

  const { scaleFactor, ...amountFields } = resolveShareRowAmount(
    row,
    portions,
    food.nutrition_basis
  );
  const basis = per100g(food);

  return {
    id: String(row.id),
    kind: 'food',
    name: text(food.name) ?? '',
    ...amountFields,
    calories: scaledNutrients(basis, scaleFactor).calories,
    ...(amountFields.editable
      ? { nutritionPer100g: basis, microsPer100g: readMicros(food.micros_json) }
      : {}),
  };
}

function foodRowsForMeal(records: ShareRecords, rootId: string): MealShareReviewRow[] {
  const foods = byId(records.foods);
  const portions = byId(records.food_portions);

  return (records.meal_foods ?? [])
    .filter((row) => row.meal_id === rootId)
    .flatMap((row) => foodRowToReview(row, foods, portions) ?? []);
}

export function reviewMealFromShare(envelope: MealShareEnvelope): MealShareReview {
  const { records, rootId, summary } = envelope;
  const meals = byId(records.meals);
  const foodRows = foodRowsForMeal(records, rootId);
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
  recipes: readonly MealShareReviewRow[],
  totalsDelta: ShareNutrients,
  name = envelope.summary.name
): MealShareEnvelope {
  const pruned = withoutUnreferencedFoods(
    records,
    new Set((records.meal_foods ?? []).map((row) => String(row.food_id)))
  );

  const foodLines = foodRowsForMeal(pruned, envelope.rootId).map(ingredientLine);
  const totals = { ...envelope.summary.totals };
  for (const key of NUTRIENT_KEYS) {
    totals[key] = Math.max(0, totals[key] + totalsDelta[key]);
  }

  return {
    ...envelope,
    records: pruned,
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

  const {
    row: next,
    foods,
    picked,
  } = applyShareFoodDraft(envelope.records, mealFoods[index], draft, row.grams ?? 0);
  const records: ShareRecords = {
    ...envelope.records,
    foods,
    meal_foods: mealFoods.map((candidate, position) => (position === index ? next : candidate)),
  };
  const after = foodRowToReview(next, byId(foods), byId(envelope.records.food_portions));
  const totalsDelta = after
    ? delta(rowNutrients(after, records), rowNutrients(row, envelope.records))
    : NO_NUTRIENTS;

  return {
    envelope: rebuiltEnvelope(
      envelope,
      records,
      previous.rows.filter((candidate) => candidate.kind === 'recipe'),
      totalsDelta
    ),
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
    envelope: rebuiltEnvelope(
      envelope,
      records,
      previous.rows.filter((candidate) => candidate.kind === 'recipe'),
      delta(NO_NUTRIENTS, removed)
    ),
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
