import type { MealPlanV1 } from '@/utils/mealPlanContract';
import { summarizeMealPlan } from '@/utils/mealPlanSummary';

const nutrition = { calories: 86, protein: 3, carbs: 19, fat: 1, fiber: 2 };
const ingredient = (name: string) => ({
  name,
  grams: 100,
  source: 'ai' as const,
  externalId: null,
  nutritionPer100g: nutrition,
});

const plan: MealPlanV1 = {
  schema: 'musclog-meal-plan',
  version: 1,
  name: 'Cutting week',
  recipes: [
    { id: 'a', name: 'Oats', servings: 1, ingredients: [ingredient('Oats'), ingredient('Milk')] },
    { id: 'b', name: 'Bowl', servings: 2, ingredients: [ingredient('Rice')] },
  ],
  meals: [
    { day: 1, mealType: 'breakfast', recipeId: 'a', servings: 1 },
    { day: 1, mealType: 'dinner', recipeId: 'b', servings: 1 },
    { day: 2, mealType: 'breakfast', recipeId: 'a', servings: 1 },
  ],
};

describe('summarizeMealPlan', () => {
  it('counts recipes, planned meals and every ingredient line across recipes', () => {
    expect(summarizeMealPlan(plan)).toEqual({
      name: 'Cutting week',
      recipes: 2,
      meals: 3,
      ingredients: 3,
    });
  });
});
