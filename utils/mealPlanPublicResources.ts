import { z } from 'zod';

import {
  MEAL_PLAN_EXAMPLE_PATH,
  MEAL_PLAN_SCHEMA_PATH,
  MEAL_PLAN_SCHEMA_URL,
  type MealPlanV1,
  mealPlanV1Schema,
} from '@/utils/mealPlanContract';

export const MEAL_PLAN_EXAMPLE: MealPlanV1 = {
  schema: 'musclog-meal-plan',
  version: 1,
  name: 'Two banana and hazelnut snacks',
  notes: 'A small snack plan; leave other meals flexible. Banana nutrition is an estimate.',
  recipes: [
    {
      id: 'banana-hazelnut',
      name: 'Banana with hazelnut spread',
      servings: 2,
      instructions: 'Slice the bananas and divide the spread across two portions.',
      ingredients: [
        {
          name: 'Bananas, raw',
          grams: 240,
          source: 'ai',
          externalId: null,
          nutritionPer100g: { calories: 89, protein: 1.1, carbs: 22.8, fat: 0.3, fiber: 2.6 },
        },
        {
          name: 'Nutella hazelnut spread',
          grams: 20,
          source: 'off',
          externalId: '3017620422003',
          nutritionPer100g: { calories: 539, protein: 6.3, carbs: 57.5, fat: 30.9, fiber: 0 },
        },
      ],
    },
  ],
  meals: [
    { day: 1, mealType: 'snack', recipeId: 'banana-hazelnut', servings: 1 },
    { day: 3, mealType: 'snack', recipeId: 'banana-hazelnut', servings: 1 },
  ],
};

export function buildMealPlanPublicResources(): { path: string; content: string }[] {
  const schema = {
    ...z.toJSONSchema(mealPlanV1Schema),
    $id: MEAL_PLAN_SCHEMA_URL,
    title: 'Musclog meal plan v1',
    description:
      'Offline-importable meal plan. Nothing is logged as eaten. Recipe IDs must be unique; every meal must reference an included recipe. No duplicate (day, mealType, recipeId) slots. Maximum 120 ingredient rows total. Values are per 100 grams, not per recipe or per 100 mL. Fiber is included in total carbs.',
  };
  const json = (value: unknown) => JSON.stringify(value, null, 2) + '\n';
  return [
    { path: MEAL_PLAN_SCHEMA_PATH, content: json(schema) },
    { path: MEAL_PLAN_EXAMPLE_PATH, content: json(MEAL_PLAN_EXAMPLE) },
  ];
}
