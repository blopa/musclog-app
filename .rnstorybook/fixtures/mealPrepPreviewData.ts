import type { ResolvedMealPlan } from '@/services/mealPlanIngredientResolution';
import type {
  MealPrepBatch,
  MealPrepBudget,
  MealPrepCookPlan,
  MealPrepIngredient,
  MealPrepReservation,
  MealPrepShoppingItem,
} from '@/services/mealPrepTypes';
import type { MealNutrients } from '@/utils/recipeGraph';

import { sampleDateIso, sampleFood, sampleMeal } from './cardNutritionData';

export const previewMealNutrients: MealNutrients = {
  calories: 450,
  protein: 53.4,
  carbs: 42,
  fat: 8,
  fiber: 4,
};
export const previewDailyTargets: MealNutrients = {
  calories: 2200,
  protein: 160,
  carbs: 260,
  fat: 65,
  fiber: 30,
};
export const previewIngredients: MealPrepIngredient[] = [
  {
    foodId: sampleFood.id,
    name: sampleFood.name,
    grams: 600,
    nutrients: { calories: 990, protein: 186, carbs: 0, fat: 24, fiber: 0 },
    micros: {},
  },
  {
    foodId: 'preview-rice',
    name: 'Brown rice',
    grams: 600,
    nutrients: { calories: 668, protein: 16, carbs: 140, fat: 6, fiber: 10 },
    micros: {},
  },
];
export const previewBatch: MealPrepBatch = {
  id: 'preview-batch',
  recipeId: sampleMeal.id,
  name: sampleMeal.name,
  multiplier: 2,
  servings: 4,
  cookedGrams: 1400,
  cookedOn: sampleDateIso,
  note: 'Refrigerate in labelled containers.',
  ingredients: previewIngredients,
  remaining: 2.5,
  unassigned: 1.5,
  closed: false,
  portions: [
    {
      id: 'preview-portion',
      batchId: 'preview-batch',
      kind: 'logged',
      servings: 1.5,
      mealType: 'lunch',
      date: sampleDateIso,
    },
  ],
};
export const previewCook: MealPrepCookPlan = {
  id: 'preview-cook',
  recipeId: sampleMeal.id,
  multiplier: 2,
  expectedServings: 4,
  date: sampleDateIso,
  name: sampleMeal.name,
  status: 'planned',
  ingredients: previewIngredients,
};
export const previewReservation: MealPrepReservation = {
  id: 'preview-reservation',
  recipeId: sampleMeal.id,
  batchId: previewBatch.id,
  date: sampleDateIso,
  mealType: 'lunch',
  servings: 1,
  name: sampleMeal.name,
  status: 'planned',
};
export const previewShoppingItems: MealPrepShoppingItem[] = [
  {
    id: 'preview-shopping-1',
    name: 'Chicken breast',
    quantity: 600,
    unit: 'g',
    checked: false,
    sources: [previewCook.id],
    manual: false,
  },
  {
    id: 'preview-shopping-2',
    name: 'Brown rice',
    quantity: 600,
    unit: 'g',
    checked: true,
    sources: [previewCook.id],
    manual: false,
  },
  {
    id: 'preview-shopping-3',
    name: 'Olive oil',
    quantity: 1,
    unit: 'item',
    checked: false,
    sources: [],
    manual: true,
  },
];
export const previewBudget: MealPrepBudget = {
  date: sampleDateIso,
  shares: { breakfast: 25, lunch: 35, dinner: 30 },
  targets: previewDailyTargets,
  allocations: {},
  unallocated: { calories: 220, protein: 16, carbs: 26, fat: 6.5, fiber: 3 },
};

export const previewExternalPlan: ResolvedMealPlan = {
  schema: 'musclog-meal-plan',
  version: 1,
  name: 'Balanced lunches',
  recipes: [
    {
      id: 'preview-external-recipe',
      name: 'Chicken rice bowl',
      servings: 2,
      ingredients: [
        {
          name: 'Chicken breast',
          grams: 300,
          source: 'ai',
          externalId: null,
          nutritionPer100g: { calories: 165, protein: 31, carbs: 0, fat: 4, fiber: 0 },
          nutritionStatus: 'ai-estimate',
        },
        {
          name: 'Brown rice',
          grams: 300,
          source: 'ai',
          externalId: null,
          nutritionPer100g: { calories: 111, protein: 2.7, carbs: 23.3, fat: 0.9, fiber: 1.8 },
          nutritionStatus: 'ai-estimate',
        },
      ],
    },
  ],
  meals: [
    { day: 1, mealType: 'lunch', recipeId: 'preview-external-recipe', servings: 1 },
    { day: 2, mealType: 'lunch', recipeId: 'preview-external-recipe', servings: 1 },
  ],
};
