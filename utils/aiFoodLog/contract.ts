import { z } from 'zod';

import type { MicrosData } from '@/database/models/Food';
import {
  type DocumentParseError,
  type NormalizerError,
  readEnvelope,
  trimmedText,
} from '@/utils/externalDocument';
import { isRecord } from '@/utils/isRecord';
import { MEAL_TYPE_ORDER } from '@/utils/mealTypes';
import { NUTRIENT_WIRE_KEYS, readStatedNutrients } from '@/utils/nutrientEstimate';

export const FOOD_LOG_SCHEMA_ID = 'musclog-food-log';
export const FOOD_LOG_MAJOR = 2;
export const MAX_FOOD_LOG_BYTES = 256 * 1024;

export const MAX_MEALS = 10;
export const MAX_FOODS = 30;
export const FOOD_NAME_MAX = 100;
export const MEAL_NAME_MAX = 80;
export const FOOD_ID_MAX = 100;
export const GRAMS_RANGE = [1, 5000] as const;
export const CALORIES_MAX = 10000;
export const MACRO_GRAMS_MAX = 1000;

export const FOOD_LOG_MEAL_TYPES = MEAL_TYPE_ORDER;
export type FoodLogMealType = (typeof FOOD_LOG_MEAL_TYPES)[number];

const TIME_SCHEMA_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const TIME_READ_PATTERN = /^([01]?\d|2[0-3]):([0-5]\d)$/;

const nameSchema = z.string().min(1).max(FOOD_NAME_MAX);
const gramsSchema = z.number().min(GRAMS_RANGE[0]).max(GRAMS_RANGE[1]);
const caloriesSchema = z.number().min(0).max(CALORIES_MAX);
const macroSchema = z.number().min(0).max(MACRO_GRAMS_MAX);
const foodIdSchema = z.string().min(1).max(FOOD_ID_MAX);
const nutrientShape = Object.fromEntries(
  NUTRIENT_WIRE_KEYS.map((key) => [key, z.number().min(0).optional()])
);

const foodSchema = z.strictObject({
  name: nameSchema,
  grams: gramsSchema,
  calories: caloriesSchema,
  protein: macroSchema,
  carbs: macroSchema,
  fat: macroSchema,
  fiber: macroSchema.optional(),
  ...nutrientShape,
});

const foodWithIdSchema = z.strictObject({
  name: nameSchema,
  grams: gramsSchema,
  foodId: foodIdSchema.optional(),
  calories: caloriesSchema.optional(),
  protein: macroSchema.optional(),
  carbs: macroSchema.optional(),
  fat: macroSchema.optional(),
  fiber: macroSchema.optional(),
  ...nutrientShape,
});

export function buildFoodLogDocumentSchema({ withFoodIds }: { withFoodIds: boolean }) {
  const mealSchema = z.strictObject({
    mealType: z.enum(FOOD_LOG_MEAL_TYPES).optional(),
    mealName: z.string().min(1).max(MEAL_NAME_MAX).optional(),
    time: z.string().regex(TIME_SCHEMA_PATTERN).optional(),
    foods: z
      .array(withFoodIds ? foodWithIdSchema : foodSchema)
      .min(1)
      .max(MAX_FOODS),
  });

  return z.strictObject({
    schema: z.literal(FOOD_LOG_SCHEMA_ID),
    version: z.literal(FOOD_LOG_MAJOR),
    meals: z.array(mealSchema).min(1).max(MAX_MEALS),
  });
}

export type FoodLogFood = {
  name: string;
  grams: number;
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  fiber?: number;
  foodId?: string;
  nutrients?: MicrosData;
};

export type FoodLogMeal = {
  mealType?: FoodLogMealType;
  mealName?: string;
  time?: string;
  foods: FoodLogFood[];
};

export type FoodLogDraft = {
  meals: FoodLogMeal[];
};

export type FoodLogParseError = DocumentParseError | 'invalidLog' | 'noFoods';

export type NormalizedFoodLog =
  | {
      ok: true;
      log: FoodLogDraft;
      skippedFoods: number;
    }
  | {
      ok: false;
      error: NormalizerError<FoodLogParseError>;
    };

const round1 = (value: number): number => Math.round(value * 10) / 10;

function toNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === 'string' && /^\s*\d+([.,]\d+)?\s*$/.test(value)) {
    return Number(value.trim().replace(',', '.'));
  }

  return undefined;
}

function bounded(value: unknown, schema: z.ZodNumber): number | undefined {
  const number = toNumber(value);
  if (number === undefined) {
    return undefined;
  }

  const parsed = schema.safeParse(number);
  return parsed.success ? round1(parsed.data) : undefined;
}

function readFood(raw: unknown): FoodLogFood | null {
  if (!isRecord(raw)) {
    return null;
  }

  const name = trimmedText(raw.name, FOOD_NAME_MAX);
  const grams = bounded(raw.grams, gramsSchema);
  if (!name || grams === undefined) {
    return null;
  }

  const foodId = trimmedText(raw.foodId, FOOD_ID_MAX);
  const calories = bounded(raw.calories, caloriesSchema);
  const protein = bounded(raw.protein, macroSchema);
  const carbs = bounded(raw.carbs, macroSchema);
  const fat = bounded(raw.fat, macroSchema);
  const fiber = bounded(raw.fiber, macroSchema);
  const nutrients = readStatedNutrients(
    Object.fromEntries(NUTRIENT_WIRE_KEYS.map((key) => [key, toNumber(raw[key])]))
  );

  const hasMacros =
    calories !== undefined && protein !== undefined && carbs !== undefined && fat !== undefined;
  if (!foodId && !hasMacros) {
    return null;
  }

  return {
    name,
    grams,
    ...(calories === undefined ? {} : { calories }),
    ...(protein === undefined ? {} : { protein }),
    ...(carbs === undefined ? {} : { carbs }),
    ...(fat === undefined ? {} : { fat }),
    ...(fiber === undefined ? {} : { fiber }),
    ...(foodId ? { foodId } : {}),
    ...(nutrients ? { nutrients } : {}),
  };
}

function readTime(value: unknown): string | undefined {
  const match = typeof value === 'string' ? TIME_READ_PATTERN.exec(value.trim()) : null;
  return match ? `${match[1].padStart(2, '0')}:${match[2]}` : undefined;
}

function readMeal(raw: Record<string, unknown>, rawFoods: unknown[]) {
  const foods: FoodLogFood[] = [];
  let skippedFoods = 0;
  for (const rawFood of rawFoods) {
    const food = readFood(rawFood);
    if (food && foods.length < MAX_FOODS) {
      foods.push(food);
    } else {
      skippedFoods += 1;
    }
  }

  const mealType = (FOOD_LOG_MEAL_TYPES as readonly unknown[]).includes(raw.mealType)
    ? (raw.mealType as FoodLogMealType)
    : undefined;
  const mealName = trimmedText(raw.mealName, MEAL_NAME_MAX);
  const time = readTime(raw.time);
  const meal: FoodLogMeal = {
    ...(mealType ? { mealType } : {}),
    ...(mealName ? { mealName } : {}),
    ...(time ? { time } : {}),
    foods,
  };

  return { meal, skippedFoods };
}

export function normalizeFoodLog(parsed: unknown): NormalizedFoodLog {
  const envelope = readEnvelope(parsed, { schemaId: FOOD_LOG_SCHEMA_ID, major: FOOD_LOG_MAJOR });
  if (!envelope.ok) {
    return envelope;
  }

  const raw = envelope.record;
  const isSingleMeal = !Array.isArray(raw.meals) && Array.isArray(raw.foods);
  const rawMeals: unknown = isSingleMeal ? [raw] : raw.meals;
  if (!Array.isArray(rawMeals) || rawMeals.length === 0) {
    return { ok: false, error: 'invalidLog' };
  }

  if (isSingleMeal && (raw.foods as unknown[]).length === 0) {
    return { ok: false, error: 'invalidLog' };
  }

  const meals: FoodLogMeal[] = [];
  let skippedFoods = 0;
  for (const rawMeal of rawMeals) {
    if (!isRecord(rawMeal) || !Array.isArray(rawMeal.foods)) {
      skippedFoods += 1;
      continue;
    }

    if (meals.length >= MAX_MEALS) {
      skippedFoods += rawMeal.foods.length;
      continue;
    }

    const read = readMeal(rawMeal, rawMeal.foods);
    skippedFoods += read.skippedFoods;
    if (read.meal.foods.length > 0) {
      meals.push(read.meal);
    }
  }

  if (meals.length === 0) {
    return { ok: false, error: 'noFoods' };
  }

  return { ok: true, skippedFoods, log: { meals } };
}
