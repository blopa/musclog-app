import { Q } from '@nozbe/watermelondb';

import { getEnglishFoundationFoodText } from '@/data/foundationFoodCatalogue';
import { database } from '@/database/database-instance';
import type Food from '@/database/models/Food';
import type Meal from '@/database/models/Meal';
import { FoodAliasService } from '@/database/services/FoodAliasService';
import { FoodService } from '@/database/services/FoodService';
import { resolveMeals } from '@/database/services/mealResolution';
import { MealService } from '@/database/services/MealService';
import { NutritionService } from '@/database/services/NutritionService';
import type { TrackMealIngredient, TrackMealItem } from '@/utils/coachAI';
import { normalizeFoodName } from '@/utils/foodName';
import {
  containingMatch,
  exactMatches,
  type ListedItem,
  pickTiedCandidate,
  type SavedCandidate,
  wordsOf,
  wordSpellings,
} from '@/utils/mealItems';
import { computeMealScaleFactor, defaultMealPortion } from '@/utils/mealPortion';
import { roundToDecimalPlaces } from '@/utils/roundDecimal';

export type SavedLibrary = { meals: readonly Meal[]; favoriteFoods: readonly Food[] };

type NamedDish = Pick<ListedItem, 'name' | 'englishName'>;

export async function loadSavedLibrary(): Promise<SavedLibrary | null> {
  const [meals, favorites, ownFoodCount] = await Promise.all([
    MealService.getAllMeals(),
    FoodService.getFavoriteFoods(),
    database
      .get<Food>('foods')
      .query(Q.where('deleted_at', Q.eq(null)), Q.where('source', Q.notEq('foundation')))
      .fetchCount(),
  ]);

  if (meals.length === 0 && ownFoodCount === 0) {
    return null;
  }

  return { meals, favoriteFoods: favorites.filter((food) => food.canScaleByGrams) };
}

function mealCandidate(meal: Meal): SavedCandidate {
  return {
    kind: 'meal',
    id: meal.id,
    names: [meal.name ?? ''],
    favorite: Boolean(meal.isFavorite),
  };
}

function foodCandidate(food: Food): SavedCandidate {
  const english = getEnglishFoundationFoodText(food).name;

  return {
    kind: 'food',
    id: food.id,
    names: [...new Set([food.name ?? '', english])],
    favorite: Boolean(food.isFavorite),
  };
}

export const favoriteCandidates = (library: SavedLibrary): SavedCandidate[] => [
  ...library.meals.filter((meal) => meal.isFavorite).map(mealCandidate),
  ...library.favoriteFoods.map(foodCandidate),
];

function searchTerms(items: readonly NamedDish[]): string[] {
  return items.flatMap(({ name, englishName }) =>
    [name, englishName ?? ''].flatMap((text) => {
      const [longest] = [...wordsOf(text)].sort((a, b) => b.length - a.length);

      return longest ? wordSpellings(text, longest) : [];
    })
  );
}

async function remembered(
  items: readonly NamedDish[],
  meals: readonly Meal[]
): Promise<(SavedCandidate | undefined)[]> {
  const picks = await FoodAliasService.findPicks(
    items.flatMap(({ name, englishName }) => (englishName ? [name, englishName] : [name]))
  );
  const foods = await FoodService.getLiveFoodsByIds(
    [...picks.values()].flatMap(({ kind, id }) => (kind === 'food' ? [id] : []))
  );

  return items.map(({ name, englishName }) => {
    const pick =
      picks.get(normalizeFoodName(name)) ??
      (englishName ? picks.get(normalizeFoodName(englishName)) : undefined);

    if (pick?.kind === 'meal') {
      const meal = meals.find((entry) => entry.id === pick.id);

      return meal ? mealCandidate(meal) : undefined;
    }

    const food = pick ? foods.get(pick.id) : undefined;

    return food ? foodCandidate(food) : undefined;
  });
}

async function settleTie(tied: readonly SavedCandidate[]): Promise<SavedCandidate | undefined> {
  if (tied.length < 2) {
    return tied[0];
  }

  const loggedAt = await Promise.all(
    tied.map(async (candidate) => {
      const value = candidate.kind === 'meal' ? candidate.names[0] : candidate.id;
      const column = candidate.kind === 'meal' ? 'logged_meal_name' : 'food_id';

      return [candidate.id, (await NutritionService.getLastLoggedAt(column, value)) ?? 0] as const;
    })
  );

  return pickTiedCandidate(tied, new Map(loggedAt));
}

export async function findSavedMatches(
  items: readonly NamedDish[],
  library: SavedLibrary,
  { containment }: { containment: boolean }
): Promise<(SavedCandidate | undefined)[]> {
  const picks = await remembered(items, library.meals);
  const meals = library.meals.map(mealCandidate);
  const found = await FoodService.searchFoodsByTerms(searchTerms(items));
  const foods = found.filter((food) => food.canScaleByGrams).map(foodCandidate);
  const favorites = library.favoriteFoods.map(foodCandidate);

  return Promise.all(
    items.map(async (item, index) => {
      if (picks[index]) {
        return picks[index];
      }

      const exact = exactMatches(item, [...meals, ...foods]);
      if (exact.length > 0) {
        return settleTie(exact);
      }

      return containment ? containingMatch(item, [...meals, ...favorites]) : undefined;
    })
  );
}

const rounded = (value: number) => roundToDecimalPlaces(value, 2);

async function mealRow(
  id: string,
  said: number | undefined,
  tag: TrackMealItem | undefined
): Promise<TrackMealIngredient | null> {
  const resolved = (await resolveMeals([id])).get(id);
  if (!resolved || resolved.meal.deletedAt || !(resolved.referenceGrams > 0)) {
    return null;
  }

  const { meal, referenceGrams, rawGrams, totalNutrients } = resolved;
  let grams = said ?? (await NutritionService.getLastLoggedMealGrams(meal.name ?? ''));
  if (grams === undefined) {
    const { totalGrams, amount } = defaultMealPortion(meal, rawGrams);
    grams = computeMealScaleFactor(meal, amount, totalGrams) * referenceGrams;
  }

  const scale = grams / referenceGrams;

  return {
    name: meal.name ?? tag?.name ?? '',
    grams: roundToDecimalPlaces(grams, 1),
    kcal: rounded(totalNutrients.calories * scale),
    protein: rounded(totalNutrients.protein * scale),
    carbs: rounded(totalNutrients.carbs * scale),
    fat: rounded(totalNutrients.fat * scale),
    fiber: rounded(totalNutrients.fiber * scale),
    mealId: meal.id,
    item: tag,
  };
}

async function foodRow(
  id: string,
  said: number | undefined,
  tag: TrackMealItem | undefined
): Promise<TrackMealIngredient | null> {
  const food = (await FoodService.getLiveFoodsByIds([id])).get(id);
  if (!food || !food.canScaleByGrams) {
    return null;
  }

  const grams =
    said ?? (await NutritionService.getLastLoggedFoodGrams(id)) ?? (await food.getBaseGramWeight());
  const [row] = await NutritionService.normalizeAiMealIngredients<TrackMealIngredient>([
    {
      name: food.name ?? tag?.name ?? '',
      grams,
      kcal: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
      fiber: 0,
      foodId: id,
      item: tag,
    },
  ]);

  return row;
}

export function savedRow(
  candidate: Pick<SavedCandidate, 'kind' | 'id'>,
  said: number | undefined,
  tag?: TrackMealItem
): Promise<TrackMealIngredient | null> {
  return candidate.kind === 'meal'
    ? mealRow(candidate.id, said, tag)
    : foodRow(candidate.id, said, tag);
}
