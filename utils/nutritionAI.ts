import { MealService } from '@/database/services/MealService';
import { NutritionService } from '@/database/services/NutritionService';
import i18n from '@/lang/lang';
import { saveGeneratedMeal } from '@/services/generatedMealSaving';
import type { GenerateMealPlanResponse, TrackMealIngredient } from '@/utils/coachNutritionTypes';

import { trackedMealTotals } from './trackedMealTotals';

export type PreparedMealPlanMeal = {
  name: string;
  description: string;
  ingredients: TrackMealIngredient[];
};

export type PreparedMealPlan = {
  description: string;
  meals: PreparedMealPlanMeal[];
};

export type MealPlanMealSummary = {
  id: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
};

export function summarizeMealPlanMeal(id: string, meal: PreparedMealPlanMeal): MealPlanMealSummary {
  const totals = trackedMealTotals(meal.ingredients);

  return {
    id,
    name: meal.name,
    calories: Math.round(totals.calories),
    protein: Math.round(totals.protein),
    carbs: Math.round(totals.carbs),
    fats: Math.round(totals.fat),
  };
}

export async function prepareMealPlan(
  response: GenerateMealPlanResponse
): Promise<PreparedMealPlan> {
  const meals = await Promise.all(
    response.meals.map(async (meal) => ({
      name: i18n.t('coach.seeded.mealPlanMealName', { name: meal.name, day: meal.day }),
      description: meal.description,
      ingredients: await NutritionService.normalizeAiMealIngredients(meal.ingredients),
    }))
  );

  return {
    description: response.description,
    meals: meals.filter((meal) => meal.ingredients.length > 0),
  };
}

export async function saveMealPlan(plan: PreparedMealPlan): Promise<MealPlanMealSummary[]> {
  const saved: MealPlanMealSummary[] = [];
  try {
    for (const meal of plan.meals) {
      const { id } = await saveGeneratedMeal(meal);
      saved.push(summarizeMealPlanMeal(id, meal));
    }
  } catch (error) {
    await Promise.allSettled(saved.map(({ id }) => MealService.deleteMeal(id)));
    throw error;
  }

  return saved;
}
