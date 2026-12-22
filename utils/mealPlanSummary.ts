import type { MealPlanV1 } from '@/utils/mealPlanContract';

export type MealPlanSummary = {
  name: string;
  recipes: number;
  meals: number;
  ingredients: number;
};

export function summarizeMealPlan(plan: MealPlanV1): MealPlanSummary {
  return {
    name: plan.name,
    recipes: plan.recipes.length,
    meals: plan.meals.length,
    ingredients: plan.recipes.reduce((sum, { ingredients }) => sum + ingredients.length, 0),
  };
}
