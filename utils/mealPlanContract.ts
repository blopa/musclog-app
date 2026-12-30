import { z } from 'zod';

import { MEAL_TYPE_ORDER } from '@/utils/mealTypes';
import { englishPrompts } from '@/utils/promptText';

export const MEAL_PLAN_SCHEMA_ID = 'musclog-meal-plan';
export const MEAL_PLAN_VERSION = 1;
export const MEAL_PLAN_MAX_BYTES = 64 * 1024;
export const MAX_MEAL_PLAN_BYTES = MEAL_PLAN_MAX_BYTES;
export const MEAL_PLAN_MAX_DAYS = 14;
export const MEAL_PLAN_MAX_RECIPES = 24;
export const MEAL_PLAN_MAX_INGREDIENTS = 120;
export const MEAL_PLAN_FILE_NAME = 'musclog-meal-plan.json';
export const MEAL_PLAN_SCHEMA_PATH = '/schemas/meal-plan/v1.json';
export const MEAL_PLAN_EXAMPLE_PATH = '/schemas/meal-plan/v1.example.json';
export const MEAL_PLAN_SCHEMA_URL = 'https://musclog.app' + MEAL_PLAN_SCHEMA_PATH;
export const MEAL_PLAN_EXAMPLE_URL = 'https://musclog.app' + MEAL_PLAN_EXAMPLE_PATH;
export const MEAL_PLAN_OPEN_KIND = 'meal-plan';
export const MEAL_PLAN_MEAL_TYPES = MEAL_TYPE_ORDER;

const text = (max: number) => z.string().min(1).max(max).regex(/\S/);
const recipeId = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/);

export const mealPlanNutritionSchema = z.strictObject({
  calories: z
    .number()
    .min(0)
    .max(1000)
    .describe(englishPrompts.mealPlanHandoff.schema.fields.calories),
  protein: z
    .number()
    .min(0)
    .max(100)
    .describe(englishPrompts.mealPlanHandoff.schema.fields.protein),
  carbs: z.number().min(0).max(100).describe(englishPrompts.mealPlanHandoff.schema.fields.carbs),
  fat: z.number().min(0).max(100).describe(englishPrompts.mealPlanHandoff.schema.fields.fat),
  fiber: z.number().min(0).max(100).describe(englishPrompts.mealPlanHandoff.schema.fields.fiber),
});

const ingredientFields = {
  name: text(120),
  grams: z
    .number()
    .min(0.01)
    .max(25000)
    .describe(englishPrompts.mealPlanHandoff.schema.fields.grams),
  nutritionPer100g: mealPlanNutritionSchema,
};

const ingredient = z.discriminatedUnion('source', [
  z.strictObject({
    ...ingredientFields,
    source: z.literal('usda'),
    externalId: z
      .string()
      .regex(/^[1-9][0-9]{0,9}$/)
      .describe(englishPrompts.mealPlanHandoff.schema.fields.usdaId),
  }),
  z.strictObject({
    ...ingredientFields,
    source: z.literal('off'),
    externalId: z
      .string()
      .regex(/^[0-9]{4,24}$/)
      .describe(englishPrompts.mealPlanHandoff.schema.fields.offId),
  }),
  z.strictObject({
    ...ingredientFields,
    source: z.literal('ai'),
    externalId: z.null().describe(englishPrompts.mealPlanHandoff.schema.fields.aiId),
  }),
]);

export const mealPlanV1Schema = z.strictObject({
  schema: z.literal(MEAL_PLAN_SCHEMA_ID),
  version: z.literal(MEAL_PLAN_VERSION),
  name: text(100),
  notes: text(500).optional(),
  recipes: z
    .array(
      z.strictObject({
        id: recipeId,
        name: text(120),
        servings: z.number().int().min(1).max(100),
        instructions: text(1500).optional(),
        ingredients: z.array(ingredient).min(1).max(30),
      })
    )
    .min(1)
    .max(MEAL_PLAN_MAX_RECIPES),
  meals: z
    .array(
      z.strictObject({
        day: z
          .number()
          .int()
          .min(1)
          .max(MEAL_PLAN_MAX_DAYS)
          .describe(englishPrompts.mealPlanHandoff.schema.fields.day),
        mealType: z.enum(MEAL_PLAN_MEAL_TYPES),
        recipeId,
        servings: z.number().min(0.05).max(20),
      })
    )
    .min(1)
    .max(70),
});

export type MealPlanV1 = z.infer<typeof mealPlanV1Schema>;
export type MealPlanIngredient = MealPlanV1['recipes'][number]['ingredients'][number];
export type MealPlanNutritionPer100g = z.infer<typeof mealPlanNutritionSchema>;

export function isPlausibleMealPlanNutrition(nutrition: MealPlanNutritionPer100g): boolean {
  return (
    nutrition.fiber <= nutrition.carbs + 0.1 &&
    nutrition.protein + nutrition.carbs + nutrition.fat <= 105
  );
}

export type MealPlanParseErrorCode =
  'too-large' | 'invalid-json' | 'invalid-plan' | 'invalid-link' | 'newer-version';

export class MealPlanParseError extends Error {
  constructor(public readonly code: MealPlanParseErrorCode) {
    super(code);
    this.name = 'MealPlanParseError';
  }
}

export function normalizeMealPlan(raw: unknown): MealPlanV1 {
  if (
    typeof raw === 'object' &&
    raw !== null &&
    'schema' in raw &&
    raw.schema === MEAL_PLAN_SCHEMA_ID &&
    'version' in raw &&
    typeof raw.version === 'number' &&
    raw.version > MEAL_PLAN_VERSION
  ) {
    throw new MealPlanParseError('newer-version');
  }

  const parsed = mealPlanV1Schema.safeParse(raw);
  if (!parsed.success) {
    throw new MealPlanParseError('invalid-plan');
  }

  const plan = parsed.data;
  const recipeIds = new Set(plan.recipes.map((recipe) => recipe.id));
  const slots = new Set<string>();
  if (
    recipeIds.size !== plan.recipes.length ||
    plan.recipes.reduce((total, recipe) => total + recipe.ingredients.length, 0) >
      MEAL_PLAN_MAX_INGREDIENTS ||
    plan.recipes.some((recipe) =>
      recipe.ingredients.some((food) => !isPlausibleMealPlanNutrition(food.nutritionPer100g))
    )
  ) {
    throw new MealPlanParseError('invalid-plan');
  }

  for (const meal of plan.meals) {
    const key = JSON.stringify([meal.day, meal.mealType, meal.recipeId]);
    if (!recipeIds.has(meal.recipeId) || slots.has(key)) {
      throw new MealPlanParseError('invalid-plan');
    }

    slots.add(key);
  }

  return plan;
}
