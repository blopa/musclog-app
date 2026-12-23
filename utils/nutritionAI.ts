import { MealService } from '@/database/services/MealService';
import { NutritionService } from '@/database/services/NutritionService';
import { saveGeneratedMeal } from '@/services/generatedMealSaving';

import type {
  GenerateMealPlanResponse,
  MacroEstimate,
  NutritionEntry,
  TrackMealIngredient,
} from './coachAI';
import { roundToDecimalPlaces } from './roundDecimal';
import { trackedMealTotals } from './trackedMealTotals';

export function normalizeMacrosByGrams(macros: MacroEstimate, grams: number): MacroEstimate {
  if (grams <= 0) {
    return macros;
  }

  const factor = 100 / grams;

  return {
    name: macros.name,
    kcal: Math.round(macros.kcal * factor),
    carbs: roundToDecimalPlaces(macros.carbs * factor),
    fat: roundToDecimalPlaces(macros.fat * factor),
    protein: roundToDecimalPlaces(macros.protein * factor),
    fiber: roundToDecimalPlaces(macros.fiber * factor),
    grams: 100,
    barcode: macros.barcode,
  };
}

export function mergeDuplicateFoods(entries: NutritionEntry[]): NutritionEntry[] {
  const merged = new Map<string, NutritionEntry>();

  for (const entry of entries) {
    const key = `${entry.productTitle}-${entry.mealType}`;
    if (merged.has(key)) {
      const existing = merged.get(key)!;
      merged.set(key, {
        ...existing,
        calories: existing.calories + entry.calories,
        carbs: existing.carbs + entry.carbs,
        fat: existing.fat + entry.fat,
        protein: existing.protein + entry.protein,
        fiber: (existing.fiber ?? 0) + (entry.fiber ?? 0),
        sodium: (existing.sodium ?? 0) + (entry.sodium ?? 0),
        sugar: (existing.sugar ?? 0) + (entry.sugar ?? 0),
      });
    } else {
      merged.set(key, entry);
    }
  }

  return Array.from(merged.values());
}

export function isValidNutritionEntry(entry: NutritionEntry): boolean {
  return !!(
    entry.productTitle &&
    entry.productTitle.trim().length > 0 &&
    entry.calories >= 0 &&
    entry.carbs >= 0 &&
    entry.fat >= 0 &&
    entry.protein >= 0 &&
    entry.mealType >= 1 &&
    entry.mealType <= 5
  );
}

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
      name: `${meal.name} (Day ${meal.day})`,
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
