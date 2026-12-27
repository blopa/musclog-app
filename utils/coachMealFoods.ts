import { getEnglishFoundationFoodText } from '@/data/foundationFoodCatalogue';
import type Food from '@/database/models/Food';
import { FoodAliasService } from '@/database/services/FoodAliasService';
import { FoodService } from '@/database/services/FoodService';
import { NutritionService } from '@/database/services/NutritionService';
import type { TrackMealIngredient } from '@/utils/coachNutritionTypes';

import { reportAiError } from './coachAI';
import { normalizeFoodName } from './foodName';
import {
  decideFoodMatch,
  type FoodCandidate,
  matchNameOf,
  searchSpellingsFor,
} from './localFoodPhoto';

function toFoodCandidate(food: Food): FoodCandidate | null {
  if (food.nutritionBasis === 'per_serving') {
    return null;
  }

  const { name, description } = getEnglishFoundationFoodText(food);

  return {
    id: food.id,
    name,
    ...(description ? { description } : {}),
    kcal: food.calories ?? 0,
    protein: food.protein ?? 0,
    carbs: food.carbs ?? 0,
    fat: food.fat ?? 0,
    fiber: food.fiber ?? 0,
  };
}

/**
 * Every food that can match an ingredient, fetched with the first word of `searchSpellingsFor` per
 * ingredient (the longest word, folded and with its accents). A match must carry every word of the
 * name, so it must carry that word too. The matches are a superset of every possible match when the
 * stored name carries the same accents as the lookup name, or none. A stored name with accents
 * looked up without them is not found, because the database search does not fold accents. No cut is
 * applied: a limit in name order could hide the right food, or cut one of two tied foods and turn a
 * tie (no match) into a confident match on the survivor.
 */
async function fetchCandidatesForTerms(terms: readonly string[]): Promise<FoodCandidate[]> {
  const uniqueTerms = [...new Set(terms.filter(Boolean))];
  if (uniqueTerms.length === 0) {
    return [];
  }

  const foods = await FoodService.searchFoodsByTerms(uniqueTerms, { includeDescription: true });

  const byId = new Map<string, FoodCandidate>();
  for (const food of foods) {
    const candidate = toFoodCandidate(food);
    if (candidate) {
      byId.set(candidate.id, candidate);
    }
  }

  return [...byId.values()];
}

async function breakTieByHistory(tied: readonly FoodCandidate[]): Promise<string | undefined> {
  const lastLoggedId = await NutritionService.getMostRecentlyLoggedFoodId(
    tied.map((candidate) => candidate.id)
  );

  return tied.find((candidate) => candidate.id === lastLoggedId)?.id;
}

async function resolveFoodId(
  lookupName: string,
  candidates: readonly FoodCandidate[]
): Promise<string | undefined> {
  const { match, tied } = decideFoodMatch(lookupName, candidates);
  if (match) {
    return match.id;
  }

  return tied.length > 0 ? breakTieByHistory(tied) : undefined;
}

type NamedIngredient = { name: string; englishName?: string };

async function rememberedFoodIds(
  ingredients: readonly NamedIngredient[]
): Promise<(string | undefined)[]> {
  try {
    const found = await FoodAliasService.findFoodIds(
      ingredients.flatMap(({ name, englishName }) => (englishName ? [name, englishName] : [name]))
    );

    return ingredients.map(
      ({ name, englishName }) =>
        found.get(normalizeFoodName(name)) ??
        (englishName ? found.get(normalizeFoodName(englishName)) : undefined)
    );
  } catch (error) {
    reportAiError(error, 'coachAI.rememberedFoods');

    return ingredients.map(() => undefined);
  }
}

export async function withRememberedFoods<T extends NamedIngredient & { foodId?: string }>(
  ingredients: readonly T[]
): Promise<T[]> {
  const remembered = await rememberedFoodIds(ingredients);

  return ingredients.map((ingredient, index) => {
    const foodId = remembered[index];

    return foodId ? { ...ingredient, foodId } : ingredient;
  });
}

export async function matchIngredientsToOwnFoods(
  ingredients: readonly { name: string; grams: number; englishName?: string }[],
  knownRemembered?: readonly (string | undefined)[]
): Promise<{
  matched: TrackMealIngredient[];
  unmatched: { name: string; grams: number }[];
}> {
  const stubs: TrackMealIngredient[] = [];
  const unmatched: { name: string; grams: number }[] = [];
  const remembered = knownRemembered ?? (await rememberedFoodIds(ingredients));

  try {
    const entries = ingredients.map((ingredient, index) => ({
      ingredient,
      lookupName: matchNameOf(ingredient),
      rememberedId: remembered[index],
    }));
    const candidates = await fetchCandidatesForTerms(
      entries
        .filter((entry) => !entry.rememberedId)
        .flatMap((entry) => searchSpellingsFor(entry.lookupName))
    );

    const foodIds = await Promise.all(
      // eslint-disable-next-line @typescript-eslint/await-thenable
      entries.map(
        ({ lookupName, rememberedId }) => rememberedId ?? resolveFoodId(lookupName, candidates)
      )
    );

    for (const [index, { ingredient }] of entries.entries()) {
      const { name, grams } = ingredient;
      const foodId = foodIds[index];
      if (foodId) {
        stubs.push({ name, grams, foodId, kcal: 0, protein: 0, carbs: 0, fat: 0 });
      } else {
        unmatched.push({ name, grams });
      }
    }

    if (stubs.length === 0) {
      return { matched: [], unmatched };
    }

    const normalized = await NutritionService.normalizeAiMealIngredients(stubs);
    const matched = normalized.filter((ingredient) => ingredient.foodId);
    for (const ingredient of normalized.filter((item) => !item.foodId)) {
      unmatched.push({ name: ingredient.name, grams: ingredient.grams });
    }

    return { matched, unmatched };
  } catch (error) {
    reportAiError(error, 'coachAI.matchIngredientsToOwnFoods');

    return {
      matched: [],
      unmatched: ingredients.map(({ name, grams }) => ({ name, grams })),
    };
  }
}
