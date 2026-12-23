import { z } from 'zod';

import type { TrackMealIngredient } from '@/utils/coachAI';
import { VOLUME_UNIT_IDS } from '@/utils/foodVolume';
import type { Ingredient } from '@/utils/mealIngredients';
import { ADDED_FAT_LEVELS, MEAL_ORIGINS } from '@/utils/mealPhotoDraft';

const optionalNumber = z
  .number()
  .nullish()
  .transform((value) => value ?? undefined)
  .optional();
const optionalText = z
  .string()
  .nullish()
  .transform((value) => value ?? undefined)
  .optional();
const optionalVolumeUnit = z
  .enum(VOLUME_UNIT_IDS)
  .nullish()
  .transform((value) => value ?? undefined)
  .optional();

const ingredientBase = {
  localId: z.string(),
  name: z.string(),
  amount: z.number(),
  referenceGrams: z.number(),
  calories: z.number(),
  protein: z.number(),
  carbs: z.number(),
  fat: z.number(),
  fiber: z.number(),
  sugar: optionalNumber,
  saturatedFat: optionalNumber,
  sodium: optionalNumber,
  alcohol: optionalNumber,
  potassium: optionalNumber,
  magnesium: optionalNumber,
  zinc: optionalNumber,
};

const ingredientSchema = z.discriminatedUnion('kind', [
  z.looseObject({
    ...ingredientBase,
    kind: z.literal('food'),
    mealFoodId: optionalText,
    foodId: z.string(),
    isPerServing: z.boolean(),
    portionId: optionalText,
    enteredUnit: optionalVolumeUnit,
    enteredAmount: optionalNumber,
    foodGramsPerMl: z.number().nullable().optional(),
    gramsPerMl: optionalNumber,
  }),
  z.looseObject({
    ...ingredientBase,
    kind: z.literal('subrecipe'),
    subrecipeRowId: optionalText,
    subrecipeMealId: z.string(),
    isDeleted: z.boolean(),
    recipeReferenceGrams: z.number(),
    recipeBasis: z.enum(['per_recipe', 'per_serving', 'per_gram']),
    recipeServingsCount: z.number(),
    servingGrams: optionalNumber,
  }),
]) satisfies z.ZodType<Ingredient>;

export const mealDraftSchema = z.object({
  mealName: z.string(),
  mealDescription: z.string(),
  image: z.string().optional(),
  preparedWeightGrams: z.number().optional(),
  nutritionBasis: z.enum(['per_recipe', 'per_serving', 'per_gram']),
  recipeServingsCount: z.number(),
  defaultPortionName: z.string(),
  servingGrams: z.number(),
  saveToMyMeals: z.boolean(),
  isFavorite: z.boolean().default(false),
  amount: z.number(),
  loggedTimeMs: z.number().optional(),
  ingredients: z.array(ingredientSchema),
});

export type MealDraft = z.infer<typeof mealDraftSchema>;

export const foodDraftSchema = z.object({
  foodName: z.string(),
  brand: z.string(),
  description: z.string(),
  barcode: z.string(),
  image: z.string().optional(),
  isFavorite: z.boolean(),
  energyUnit: z.enum(['kcal', 'kj']),
  calories: z.string(),
  protein: z.string(),
  carbs: z.string(),
  fat: z.string(),
  fiber: z.string(),
  micronutrients: z.record(z.string(), z.string()),
  selectedPortionIds: z.array(z.string()),
  nutritionBasis: z.enum(['per_100g', 'per_serving']),
  servingName: z.string(),
});

export type FoodDraft = z.infer<typeof foodDraftSchema>;

export const exerciseDraftSchema = z.object({
  name: z.string(),
  primaryMuscle: z.string().nullable(),
  secondaryMuscles: z.array(z.string()),
  isBodyweightOnly: z.boolean(),
  image: z.string().optional(),
});

export type ExerciseDraft = z.infer<typeof exerciseDraftSchema>;

const workoutDraftSetSchema = z.object({
  reps: z.number(),
  weight: z.number(),
  restTimeAfter: z.number().optional(),
  setType: z.string().optional(),
});

const workoutDraftExerciseSchema = z.object({
  exerciseId: z.string(),
  sets: z.array(workoutDraftSetSchema),
  isBodyweight: z.boolean(),
  groupId: z.string().optional(),
  notes: z.string().optional(),
  progression: z.unknown().optional(),
});

const summaryDraftExerciseSchema = z
  .object({
    id: z.string(),
    sets: z.number().int().min(0).max(100),
    reps: z.number(),
    weight: z.number(),
    isBodyweight: z.boolean(),
    restTimeAfter: z.number().optional(),
    groupId: z.string().optional(),
    setType: z.string().optional(),
    notes: z.string().optional(),
    progression: z.unknown().optional(),
  })
  .transform(({ id, sets, reps, weight, restTimeAfter, setType, ...rest }) => ({
    ...rest,
    exerciseId: id,
    sets: Array.from({ length: sets }, () => ({ reps, weight, restTimeAfter, setType })),
  }));

export const workoutDraftSchema = z.object({
  title: z.string(),
  description: z.string(),
  insights: z.string(),
  type: z.string(),
  icon: z.string().optional(),
  days: z.array(z.number()),
  planIds: z.array(z.string()),
  exercises: z.array(z.union([workoutDraftExerciseSchema, summaryDraftExerciseSchema])),
});

export type WorkoutDraft = z.infer<typeof workoutDraftSchema>;

export const mealPhotoDraftSchema = z.object({
  photos: z.array(z.string()),
  name: z.string(),
  description: z.string(),
  origin: z.enum(MEAL_ORIGINS).nullable(),
  addedFat: z.enum(ADDED_FAT_LEVELS).nullable(),
  tags: z.array(z.string()),
});

export type StoredMealPhotoDraft = z.infer<typeof mealPhotoDraftSchema>;

const trackedIngredientSchema = z.looseObject({
  name: z.string(),
  kcal: z.number(),
  protein: z.number(),
  carbs: z.number(),
  fat: z.number(),
  fiber: z.number().optional(),
  grams: z.number(),
  foodId: z.string().optional(),
  mealId: z.string().optional(),
  item: z.object({ index: z.number(), name: z.string(), said: z.boolean() }).optional(),
}) satisfies z.ZodType<TrackMealIngredient>;

export const mealEstimateDraftSchema = z.object({
  meal: z.object({
    name: z.string(),
    type: z.string(),
    calories: z.number(),
    protein: z.number(),
    carbs: z.number(),
    fat: z.number(),
    grams: z.number(),
  }),
  ingredients: z.array(trackedIngredientSchema),
  changedRows: z.array(z.number()),
  portionGrams: z.number().optional(),
  photo: z.string().optional(),
});

export type MealEstimateDraft = z.infer<typeof mealEstimateDraftSchema>;
