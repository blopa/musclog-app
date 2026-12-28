import { median } from 'simple-statistics';

import type {
  TrackedMeal,
  TrackMealIngredient,
  TrackMealResponse,
} from '@/utils/coachNutritionTypes';

import { normalizeFoodName } from './foodName';
import type { MealObservation } from './mealObservation';
import { ingredientMacroProblems } from './mealPlausibility';

const round1 = (value: number): number => Math.round(value * 10) / 10;

const MACRO_KEYS = ['kcal', 'protein', 'carbs', 'fat', 'fiber'] as const;

function mostCommon(counts: readonly number[]): number {
  const tally = new Map<number, number>();
  for (const count of counts) {
    tally.set(count, (tally.get(count) ?? 0) + 1);
  }

  let best = counts[0];
  for (const [count, times] of tally) {
    if (times > (tally.get(best) ?? 0)) {
      best = count;
    }
  }

  return best;
}

function nearestOccurrence(
  occurrences: TrackMealIngredient[],
  medians: Record<(typeof MACRO_KEYS)[number], number>,
  grams: number
): TrackMealIngredient {
  let best = occurrences[0];
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const item of occurrences) {
    let distance = 0;
    for (const key of MACRO_KEYS) {
      const value =
        item.grams > 0 && Number.isFinite(item[key] ?? 0) ? (item[key] ?? 0) / item.grams : 0;
      distance += Math.abs(value - medians[key]) / (Math.abs(medians[key]) + 0.01);
    }

    if (distance < bestDistance) {
      bestDistance = distance;
      best = item;
    }
  }

  const scaled = {} as Record<(typeof MACRO_KEYS)[number], number>;
  for (const key of MACRO_KEYS) {
    const value =
      best.grams > 0 && Number.isFinite(best[key] ?? 0) ? (best[key] ?? 0) / best.grams : 0;
    scaled[key] = value * grams;
  }

  return { ...best, grams, ...scaled };
}

function withTableNumbers(
  merged: TrackMealIngredient,
  occurrences: readonly TrackMealIngredient[]
): TrackMealIngredient {
  const codes = occurrences.flatMap((item) => item.tableFoodCode ?? []);
  if (codes.length === 0) {
    return merged;
  }

  const tableFoodCode = mostCommon(codes);
  const row = occurrences.reduce((best, item) =>
    item.tableFoodCode === tableFoodCode &&
    (best.tableFoodCode !== tableFoodCode || item.grams > best.grams)
      ? item
      : best
  );
  const share = row.grams > 0 ? merged.grams / row.grams : 0;

  return {
    ...merged,
    kcal: round1(row.kcal * share),
    protein: round1(row.protein * share),
    carbs: round1(row.carbs * share),
    fat: round1(row.fat * share),
    fiber: round1((row.fiber ?? 0) * share),
    microsPer100g: row.microsPer100g,
    tableFoodCode,
  };
}

function mergeIngredient(occurrences: TrackMealIngredient[]): TrackMealIngredient {
  const grams = median(occurrences.map((item) => item.grams));
  const merged: TrackMealIngredient = {
    name: occurrences[0].name,
    grams: round1(grams),
    kcal: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
  };

  const perGram = (key: (typeof MACRO_KEYS)[number]) =>
    median(
      occurrences.map((item) =>
        item.grams > 0 && Number.isFinite(item[key] ?? 0) ? (item[key] ?? 0) / item.grams : 0
      )
    );

  const medians = {} as Record<(typeof MACRO_KEYS)[number], number>;
  for (const key of MACRO_KEYS) {
    medians[key] = perGram(key);
  }

  const noFiber = occurrences.every((item) => item.fiber == null);
  const fromMedians = { ...merged };
  for (const key of MACRO_KEYS) {
    if (key === 'fiber' && noFiber) {
      continue;
    }

    fromMedians[key] = round1(medians[key] * grams);
  }

  if (ingredientMacroProblems(fromMedians).length === 0) {
    Object.assign(merged, fromMedians);
  } else {
    const nearest = nearestOccurrence(occurrences, medians, grams);
    for (const key of MACRO_KEYS) {
      if (key === 'fiber' && noFiber) {
        continue;
      }

      merged[key] = round1(nearest[key] ?? 0);
    }
  }

  const ids = new Map<string, number>();
  for (const item of occurrences) {
    if (item.foodId) {
      ids.set(item.foodId, (ids.get(item.foodId) ?? 0) + 1);
    }
  }

  const [topId, topTimes] = [...ids.entries()].sort((a, b) => b[1] - a[1])[0] ?? [];
  if (topId && topTimes > occurrences.length / 2) {
    return { ...merged, foodId: topId };
  }

  return withTableNumbers(merged, occurrences);
}

export function keepsAtHalf(agreeingLooks: readonly number[] | undefined): boolean {
  return agreeingLooks ? new Set(agreeingLooks).size >= 2 : false;
}

function mergeMeals(meals: TrackedMeal[], keepAtHalf: boolean): TrackedMeal {
  const first = meals[0];
  const need = meals.length / 2;
  const order: string[] = [];
  const byName = new Map<string, TrackMealIngredient[]>();

  for (const meal of meals) {
    const seenInMeal = new Set<string>();
    for (const ingredient of meal.ingredients ?? []) {
      const key = normalizeFoodName(ingredient.name);
      if (!key || seenInMeal.has(key)) {
        continue;
      }

      seenInMeal.add(key);
      if (!byName.has(key)) {
        byName.set(key, []);
        order.push(key);
      }

      byName.get(key)!.push(ingredient);
    }
  }

  const kept = (key: string): boolean => {
    const found = byName.get(key)!.length;

    return keepAtHalf ? found >= need : found > need;
  };

  return {
    ...first,
    ingredients: order.filter(kept).map((key) => mergeIngredient(byName.get(key)!)),
  };
}

const normalizedMealName = (meal: TrackedMeal): string => normalizeFoodName(meal.mealName ?? '');

function alignMeals(reference: TrackedMeal[], candidate: TrackedMeal[]): number[] | undefined {
  if (reference.length === 1 && candidate.length === 1) {
    return [0];
  }

  const typeCounts = new Map<string, number>();
  for (const { mealType } of reference) {
    typeCounts.set(mealType, (typeCounts.get(mealType) ?? 0) + 1);
  }

  const indexes: number[] = [];
  const used = new Set<number>();
  for (const meal of reference) {
    const repeated = typeCounts.get(meal.mealType) !== 1;
    const name = repeated ? normalizedMealName(meal) : '';
    const matches = candidate.flatMap((item, index) =>
      item.mealType === meal.mealType && (!repeated || (name && normalizedMealName(item) === name))
        ? [index]
        : []
    );
    if (matches.length !== 1 || used.has(matches[0])) {
      return undefined;
    }

    indexes.push(matches[0]);
    used.add(matches[0]);
  }

  return used.size === candidate.length ? indexes : undefined;
}

export function consensusMeals(
  samples: TrackMealResponse[],
  lookOfSample?: number[]
): TrackMealResponse {
  if (samples.length <= 1) {
    return samples[0];
  }

  const counts = samples.map((sample) => sample.meals?.length ?? 0);
  const layout = mostCommon(counts);
  const agreeingIndexes = samples
    .map((_, index) => index)
    .filter((index) => (samples[index].meals?.length ?? 0) === layout);
  const agreeing = agreeingIndexes.map((index) => samples[index]);
  const keepAtHalf = keepsAtHalf(
    lookOfSample ? agreeingIndexes.map((index) => lookOfSample[index]) : undefined
  );
  const reference = agreeing[0];
  const referenceMeals = reference.meals ?? [];
  const aligned = [referenceMeals];
  for (const sample of agreeing.slice(1)) {
    const meals = sample.meals ?? [];
    const order = alignMeals(referenceMeals, meals);
    if (!order) {
      return reference;
    }

    aligned.push(order.map((index) => meals[index]));
  }

  return {
    ...reference,
    meals: referenceMeals.map((_, position) =>
      mergeMeals(
        aligned.map((meals) => meals[position]),
        keepAtHalf
      )
    ),
  };
}

export const MEAL_AGREEMENT_KCAL_TOLERANCE = 0.15;

const mealKcal = (meal: TrackedMeal): number =>
  (meal.ingredients ?? []).reduce((total, ingredient) => total + (ingredient.kcal || 0), 0);

const ingredientKeys = (meal: TrackedMeal): Set<string> =>
  new Set(
    (meal.ingredients ?? []).map((ingredient) => normalizeFoodName(ingredient.name)).filter(Boolean)
  );

export function mealsAgree(
  a: TrackMealResponse,
  b: TrackMealResponse,
  tolerance: number = MEAL_AGREEMENT_KCAL_TOLERANCE
): boolean {
  const left = a.meals ?? [];
  const right = b.meals ?? [];
  if (left.length !== right.length) {
    return false;
  }

  const alignment = alignMeals(left, right);
  if (!alignment) {
    return false;
  }

  return left.every((meal, position) => {
    const other = right[alignment[position]];
    const keys = ingredientKeys(meal);
    const otherKeys = ingredientKeys(other);
    if (keys.size !== otherKeys.size || [...keys].some((key) => !otherKeys.has(key))) {
      return false;
    }

    const kcal = mealKcal(meal);
    const otherKcal = mealKcal(other);
    const larger = Math.max(kcal, otherKcal);

    return larger === 0 || Math.abs(kcal - otherKcal) / larger <= tolerance;
  });
}

export function observationIsUncertain(observation: Pick<MealObservation, 'uncertain'>): boolean {
  return observation.uncertain.length > 0;
}

export function mealStageIsSettled({
  samples,
  look,
  rechecked,
}: {
  samples: TrackMealResponse[];
  look: Pick<MealObservation, 'uncertain'>;
  rechecked: boolean[];
}): boolean {
  return (
    samples.length >= 2 &&
    !observationIsUncertain(look) &&
    !rechecked.some(Boolean) &&
    samples.slice(1).every((sample) => mealsAgree(samples[0], sample))
  );
}
