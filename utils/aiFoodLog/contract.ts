import { z } from 'zod';

import type { MealType } from '@/database/models/NutritionLog';
import {
  type DocumentParseError,
  type NormalizerError,
  readEnvelope,
  trimmedText,
} from '@/utils/externalDocument';
import { isRecord } from '@/utils/isRecord';

export const FOOD_LOG_SCHEMA_ID = 'musclog-food-log';
export const FOOD_LOG_MAJOR = 1;
export const MAX_FOOD_LOG_BYTES = 64 * 1024;

export const MAX_FOODS = 30;
export const FOOD_NAME_MAX = 100;
export const MEAL_NAME_MAX = 80;
export const FOOD_ID_MAX = 100;
export const GRAMS_RANGE = [1, 5000] as const;
export const CALORIES_MAX = 10000;
export const MACRO_GRAMS_MAX = 1000;

export const FOOD_LOG_MEAL_TYPES = [
  'breakfast',
  'lunch',
  'dinner',
  'snack',
  'other',
] as const satisfies readonly MealType[];
export type FoodLogMealType = (typeof FOOD_LOG_MEAL_TYPES)[number];

const nameSchema = z.string().min(1).max(FOOD_NAME_MAX);
const gramsSchema = z.number().min(GRAMS_RANGE[0]).max(GRAMS_RANGE[1]);
const caloriesSchema = z.number().min(0).max(CALORIES_MAX);
const macroSchema = z.number().min(0).max(MACRO_GRAMS_MAX);
const foodIdSchema = z.string().min(1).max(FOOD_ID_MAX);

const foodSchema = z.strictObject({
  name: nameSchema,
  grams: gramsSchema,
  calories: caloriesSchema,
  protein: macroSchema,
  carbs: macroSchema,
  fat: macroSchema,
  fiber: macroSchema.optional(),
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
});

export function buildFoodLogDocumentSchema({ withFoodIds }: { withFoodIds: boolean }) {
  return z.strictObject({
    schema: z.literal(FOOD_LOG_SCHEMA_ID),
    version: z.literal(FOOD_LOG_MAJOR),
    mealType: z.enum(FOOD_LOG_MEAL_TYPES).optional(),
    mealName: z.string().min(1).max(MEAL_NAME_MAX).optional(),
    foods: z
      .array(withFoodIds ? foodWithIdSchema : foodSchema)
      .min(1)
      .max(MAX_FOODS),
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
};

export type FoodLogDraft = {
  mealType?: FoodLogMealType;
  mealName?: string;
  foods: FoodLogFood[];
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
  };
}

export function normalizeFoodLog(parsed: unknown): NormalizedFoodLog {
  const envelope = readEnvelope(parsed, { schemaId: FOOD_LOG_SCHEMA_ID, major: FOOD_LOG_MAJOR });
  if (!envelope.ok) {
    return envelope;
  }

  const raw = envelope.record;
  if (!Array.isArray(raw.foods) || raw.foods.length === 0) {
    return { ok: false, error: 'invalidLog' };
  }

  const foods: FoodLogFood[] = [];
  let skippedFoods = 0;
  for (const rawFood of raw.foods) {
    const food = readFood(rawFood);
    if (food && foods.length < MAX_FOODS) {
      foods.push(food);
    } else {
      skippedFoods += 1;
    }
  }

  if (foods.length === 0) {
    return { ok: false, error: 'noFoods' };
  }

  const mealType = (FOOD_LOG_MEAL_TYPES as readonly unknown[]).includes(raw.mealType)
    ? (raw.mealType as FoodLogMealType)
    : undefined;

  const mealName = trimmedText(raw.mealName, MEAL_NAME_MAX);

  return {
    ok: true,
    skippedFoods,
    log: {
      ...(mealType ? { mealType } : {}),
      ...(mealName ? { mealName } : {}),
      foods,
    },
  };
}
