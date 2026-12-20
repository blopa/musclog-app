import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import type Food from '@/database/models/Food';
import type Meal from '@/database/models/Meal';
import type NutritionLog from '@/database/models/NutritionLog';
import type { MealType } from '@/database/models/NutritionLog';
import { fetchByIds, fetchMapByIds } from '@/database/queryByIds';
import { resolveMeals } from '@/database/services/mealResolution';
import { formatLocalCalendarDayIso, parseLocalCalendarDate } from '@/utils/calendarDate';
import { type MealNutrients, scaleMealNutrients, ZERO_MEAL_NUTRIENTS } from '@/utils/recipeGraph';

import { mealPrep } from './mealPrep';

export type MealPrepSuggestionReason =
  'prepared' | 'budget-fit' | 'preferred-ingredient' | 'favorite' | 'recent' | 'saved';

export type MealPrepSuggestion = (
  | { kind: 'batch'; batchId: string; recipeId?: string; availableServings: number }
  | { kind: 'recipe'; recipeId: string; batchId?: undefined; availableServings?: undefined }
) & {
  key: string;
  name: string;
  servings: number;
  nutrients: MealNutrients;
  reasons: MealPrepSuggestionReason[];
};

type IngredientPreferences = {
  preferredIngredients?: readonly string[];
  excludedIngredients?: readonly string[];
  omitKeys?: readonly string[];
  limit?: number;
};

export type MealPrepSuggestionRequest = IngredientPreferences & {
  date: string;
  mealType: MealType;
  replacingReservationId?: string;
};

type Candidate = {
  name: string;
  recipeId: string;
  ingredients: string[];
  nutrientsPerServing: MealNutrients;
  favorite?: boolean;
  recentAt?: number;
} & ({ kind: 'batch'; batchId: string; available: number } | { kind: 'recipe' });

const MEAL_TYPES: readonly MealType[] = ['breakfast', 'lunch', 'dinner', 'snack', 'other'];
const MAX_RESOLVED_INGREDIENTS = 220; // Matches the Meal Prep ledger's write limit.
const LOOKBACK_MS = 60 * 24 * 60 * 60 * 1000;
const PRACTICAL_PORTIONS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2] as const;
const BUDGET_WEIGHTS: Record<keyof MealNutrients, number> = {
  calories: 0.48,
  protein: 0.29,
  carbs: 0.1,
  fat: 0.08,
  fiber: 0.05,
};
const BUDGET_FLOOR: MealNutrients = {
  calories: 100,
  protein: 10,
  carbs: 10,
  fat: 5,
  fiber: 3,
};

function searchText(value: string): string {
  return value
    .normalize('NFKD')
    .toLowerCase()
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function normalizedTerms(terms: readonly string[] = []): string[] {
  return [...new Set(terms.map(searchText).filter(Boolean))];
}

function hasIngredient(ingredients: readonly string[], term: string): boolean {
  // Partial terms cover forms such as eggs/egg and chickpeas/chickpea. This
  // is a name preference, not an allergy, label, or cross-contact check.
  return ingredients.some((ingredient) => ingredient.includes(term));
}

function nutritionIsValid(nutrients: MealNutrients): boolean {
  return Object.values(nutrients).every((value) => Number.isFinite(value) && value >= 0);
}

function budgetDistance(actual: MealNutrients, budget: MealNutrients): number {
  let weightedDistance = 0;
  let activeWeight = 0;
  for (const key of Object.keys(BUDGET_WEIGHTS) as (keyof MealNutrients)[]) {
    const target = budget[key];
    if (!Number.isFinite(target) || target <= 0) {
      continue;
    }

    const weight = BUDGET_WEIGHTS[key];
    weightedDistance +=
      weight * Math.min(3, Math.abs(actual[key] - target) / Math.max(target, BUDGET_FLOOR[key]));
    activeWeight += weight;
  }

  return activeWeight > 0 ? weightedDistance / activeWeight : 0;
}

function bestPortion(candidate: Candidate, budget: MealNutrients | undefined) {
  const max = candidate.kind === 'batch' ? Math.min(candidate.available, 2) : 2;
  if (!Number.isFinite(max) || max < 0.25) {
    return undefined;
  }

  const portions: number[] = PRACTICAL_PORTIONS.filter((servings) => servings <= max);
  if (!portions.length) {
    portions.push(0.25);
  }

  // A fractional leftover is useful, but avoid inventing arbitrary precision.
  const baseline = portions.reduce((best, value) =>
    Math.abs(value - 1) < Math.abs(best - 1) ? value : best
  );
  const result = portions
    .map((servings) => {
      const nutrients = scaleMealNutrients(candidate.nutrientsPerServing, servings);
      const distance = budget ? budgetDistance(nutrients, budget) : 0;
      return { servings, nutrients, distance };
    })
    .sort(
      (a, b) =>
        a.distance +
          0.1 * Math.abs(a.servings - baseline) -
          (b.distance + 0.1 * Math.abs(b.servings - baseline)) ||
        Math.abs(a.servings - baseline) - Math.abs(b.servings - baseline) ||
        a.servings - b.servings
    )[0];
  return result;
}

/** Pure deterministic ranking. It neither writes a plan nor logs a meal. */
export function rankMealPrepSuggestions(
  candidates: readonly Candidate[],
  options: IngredientPreferences & { budget?: MealNutrients } = {}
): MealPrepSuggestion[] {
  const preferred = normalizedTerms(options.preferredIngredients);
  const excluded = normalizedTerms(options.excludedIngredients);
  const omitted = new Set(options.omitKeys);
  const budget =
    options.budget &&
    Object.values(options.budget).some((value) => Number.isFinite(value) && value > 0)
      ? options.budget
      : undefined;

  const scored = candidates.flatMap((candidate) => {
    const key =
      candidate.kind === 'batch' ? `batch:${candidate.batchId}` : `recipe:${candidate.recipeId}`;
    const ingredients = candidate.ingredients.map(searchText).filter(Boolean);
    if (
      omitted.has(key) ||
      !ingredients.length ||
      excluded.some((term) => hasIngredient(ingredients, term)) ||
      !nutritionIsValid(candidate.nutrientsPerServing)
    ) {
      return [];
    }

    const portion = bestPortion(candidate, budget);
    if (!portion) {
      return [];
    }

    const { servings, nutrients, distance } = portion;
    const preferenceMatch = preferred.filter((term) => hasIngredient(ingredients, term)).length;
    const reasons: MealPrepSuggestionReason[] = [];
    if (candidate.kind === 'batch') {
      reasons.push('prepared');
    }

    if (budget && distance <= 0.2) {
      reasons.push('budget-fit');
    }

    if (preferenceMatch) {
      reasons.push('preferred-ingredient');
    }

    if (candidate.favorite) {
      reasons.push('favorite');
    }

    if (candidate.recentAt) {
      reasons.push('recent');
    }

    if (!reasons.length) {
      reasons.push('saved');
    }

    const score =
      (candidate.kind === 'batch' ? 0.35 : 0) +
      (preferred.length ? (0.32 * preferenceMatch) / preferred.length : 0) +
      (candidate.favorite ? 0.12 : 0) +
      (candidate.recentAt ? 0.08 : 0) -
      distance;
    const choice =
      candidate.kind === 'batch'
        ? {
            kind: 'batch' as const,
            batchId: candidate.batchId,
            recipeId: candidate.recipeId,
            availableServings: candidate.available,
          }
        : { kind: 'recipe' as const, recipeId: candidate.recipeId };
    return [
      {
        suggestion: { ...choice, key, name: candidate.name, servings, nutrients, reasons },
        score,
        recentAt: candidate.recentAt ?? 0,
      },
    ];
  });
  const limit = Number.isFinite(options.limit)
    ? Math.min(12, Math.max(0, Math.trunc(options.limit ?? 6)))
    : 6;
  return scored
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.recentAt - a.recentAt ||
        (a.suggestion.key < b.suggestion.key ? -1 : a.suggestion.key > b.suggestion.key ? 1 : 0)
    )
    .slice(0, limit)
    .map(({ suggestion }) => suggestion);
}

async function recentMeals(
  meals: readonly Meal[],
  mealType: MealType
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  for (const meal of meals) {
    counts.set(meal.name, (counts.get(meal.name) ?? 0) + 1);
  }

  // Old diary groups usually retain the meal name, not a recipe ID. Do not
  // attribute a log to either recipe when the name is shared.
  const uniqueNames = [...counts].flatMap(([name, count]) => (count === 1 ? [name] : []));
  const now = Date.now();
  const logs = await fetchByIds<NutritionLog>(
    'nutrition_logs',
    'logged_meal_name',
    uniqueNames,
    Q.where('deleted_at', Q.eq(null)),
    Q.where('type', mealType),
    Q.where('date', Q.between(now - LOOKBACK_MS, now))
  );
  const latest = new Map<string, number>();
  for (const log of logs) {
    if (log.loggedMealName) {
      latest.set(log.loggedMealName, Math.max(log.date, latest.get(log.loggedMealName) ?? 0));
    }
  }

  return latest;
}

/** Load candidates from the local diary, recipe library, and prepared inventory only. */
export async function getMealPrepSuggestions(
  request: MealPrepSuggestionRequest
): Promise<MealPrepSuggestion[]> {
  const targetDay = parseLocalCalendarDate(request.date);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(request.date) ||
    !Number.isFinite(targetDay.getTime()) ||
    formatLocalCalendarDayIso(targetDay) !== request.date ||
    !MEAL_TYPES.includes(request.mealType)
  ) {
    throw new Error('Choose a valid meal slot');
  }

  const [state, meals] = await Promise.all([
    mealPrep.list(),
    database
      .get<Meal>('meals')
      .query(
        Q.where('deleted_at', Q.eq(null)),
        Q.or(Q.where('is_archived', false), Q.where('is_archived', Q.eq(null)))
      )
      .fetch(),
  ]);
  if (state.planningEnabled === false) {
    return [];
  }

  const savedBudget = state.budgets.find(
    (entry) => entry.date === request.date && (entry.shares[request.mealType] ?? 0) > 0
  );
  const [resolved, recency, budgetPreview] = await Promise.all([
    resolveMeals(meals.map((entry) => entry.id)),
    recentMeals(meals, request.mealType),
    savedBudget
      ? mealPrep.previewBudgets({ date: savedBudget.date, shares: savedBudget.shares })
      : Promise.resolve(null),
  ]);
  const foods = await fetchMapByIds<Food>(
    'foods',
    'id',
    [...resolved.values()].flatMap((entry) => entry.lines.map(({ foodId }) => foodId))
  );
  const recipes: Candidate[] = [...resolved.values()].flatMap((entry) => {
    const { meal, lines, issues } = entry;
    if (
      meal.deletedAt ||
      meal.isArchived ||
      issues.length ||
      !lines.length ||
      lines.length > MAX_RESOLVED_INGREDIENTS
    ) {
      return [];
    }

    const ingredients = lines.map((line) => foods.get(line.foodId));
    if (ingredients.some((food) => !food || food.deletedAt || !food.name.trim())) {
      return [];
    }

    if (
      lines.some(
        (line) =>
          !Number.isFinite(line.referenceGrams) ||
          line.referenceGrams <= 0 ||
          !line.nutrients ||
          !nutritionIsValid(line.nutrients)
      )
    ) {
      return [];
    }

    const servings =
      meal.recipeServingsCount && meal.recipeServingsCount > 0 ? meal.recipeServingsCount : 1;
    return [
      {
        kind: 'recipe',
        name: meal.name,
        recipeId: meal.id,
        ingredients: ingredients.map((food) => food!.name),
        nutrientsPerServing: scaleMealNutrients(entry.totalNutrients, 1 / servings),
        favorite: meal.isFavorite,
        recentAt: recency.get(meal.name),
      },
    ];
  });
  const existing = state.reservations.find(
    (entry) =>
      entry.id === request.replacingReservationId &&
      entry.status === 'planned' &&
      entry.date === request.date &&
      entry.mealType === request.mealType
  );
  const recipeCandidates = new Map(recipes.map((recipe) => [recipe.recipeId, recipe]));
  const batches: Candidate[] = state.batches.flatMap((batch) => {
    if (batch.closed || !Number.isFinite(batch.servings) || batch.servings <= 0) {
      return [];
    }

    const released = existing?.batchId === batch.id ? existing.servings : 0;
    const available = Math.min(batch.remaining, batch.unassigned + released);
    if (available < 0.25 || !batch.ingredients.length) {
      return [];
    }

    const total = batch.ingredients.reduce(
      (acc, ingredient) => ({
        calories: acc.calories + ingredient.nutrients.calories,
        protein: acc.protein + ingredient.nutrients.protein,
        carbs: acc.carbs + ingredient.nutrients.carbs,
        fat: acc.fat + ingredient.nutrients.fat,
        fiber: acc.fiber + ingredient.nutrients.fiber,
      }),
      ZERO_MEAL_NUTRIENTS
    );
    const recipe = recipeCandidates.get(batch.recipeId);
    return [
      {
        kind: 'batch',
        batchId: batch.id,
        recipeId: batch.recipeId,
        name: batch.name,
        ingredients: batch.ingredients.map(({ name }) => name),
        nutrientsPerServing: scaleMealNutrients(total, 1 / batch.servings),
        available,
        favorite: recipe?.favorite,
        recentAt: recipe?.recentAt,
      },
    ];
  });
  return rankMealPrepSuggestions([...batches, ...recipes], {
    ...request,
    budget: budgetPreview?.allocations[request.mealType],
  });
}
