import { getEnglishFoundationFoodText } from '@/data/foundationFoodCatalogue';
import type Food from '@/database/models/Food';
import { FoodAliasService } from '@/database/services/FoodAliasService';
import { FoodService } from '@/database/services/FoodService';
import { NutritionService } from '@/database/services/NutritionService';
import type { TrackMealIngredient } from '@/utils/coachNutritionTypes';

import { type CoachAIConfig, reportAiError } from './coachAI';
import { normalizeFoodName } from './foodName';
import { foodTableRow } from './foodTable/foodTableRow';
import {
  decideFoodMatch,
  type FoodCandidate,
  matchNameOf,
  searchSpellingsFor,
} from './localFoodPhoto';
import { providerPolicyFor } from './providerPolicy';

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

type FoodToMatch = { name: string; grams: number; englishName?: string };

type FoodRow = TrackMealIngredient | null;

async function ownFoodRows(
  ingredients: readonly FoodToMatch[],
  knownRemembered?: readonly (string | undefined)[]
): Promise<FoodRow[]> {
  const remembered = knownRemembered ?? (await rememberedFoodIds(ingredients));

  try {
    const entries = ingredients.map((ingredient, index) => ({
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
    const stubs = ingredients.flatMap(({ name, grams }, index): TrackMealIngredient[] => {
      const foodId = foodIds[index];

      return foodId ? [{ name, grams, foodId, kcal: 0, protein: 0, carbs: 0, fat: 0 }] : [];
    });
    if (stubs.length === 0) {
      return ingredients.map(() => null);
    }

    const numbered = (await NutritionService.normalizeAiMealIngredients(stubs)).values();

    return foodIds.map((foodId): FoodRow => {
      const row = foodId ? numbered.next().value : undefined;

      return row?.foodId ? row : null;
    });
  } catch (error) {
    reportAiError(error, 'coachAI.matchIngredientsToKnownFoods');

    return ingredients.map(() => null);
  }
}

function withFoodTableRows(ingredients: readonly FoodToMatch[], rows: FoodRow[]): FoodRow[] {
  try {
    return rows.map((row, index) => row ?? foodTableRow(ingredients[index]));
  } catch (error) {
    reportAiError(error, 'coachAI.foodTable');

    return rows;
  }
}

export async function matchIngredientsToKnownFoods(
  config: CoachAIConfig,
  ingredients: readonly FoodToMatch[],
  knownRemembered?: readonly (string | undefined)[]
): Promise<{
  rows: FoodRow[];
  matched: TrackMealIngredient[];
  unmatched: { name: string; grams: number }[];
}> {
  const ownRows = await ownFoodRows(ingredients, knownRemembered);
  const rows = providerPolicyFor(config).usesFoodTable
    ? withFoodTableRows(ingredients, ownRows)
    : ownRows;

  return {
    rows,
    matched: rows.flatMap((row) => row ?? []),
    unmatched: ingredients.flatMap(({ name, grams }, index) =>
      rows[index] ? [] : [{ name, grams }]
    ),
  };
}
