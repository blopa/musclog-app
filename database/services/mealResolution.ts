import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import type Food from '@/database/models/Food';
import type Meal from '@/database/models/Meal';
import type MealFood from '@/database/models/MealFood';
import type MealSubrecipe from '@/database/models/MealSubrecipe';
import { fetchByIds, fetchMapByIds } from '@/database/queryByIds';
import { parseVolumeUnit } from '@/utils/foodVolume';
import { handleError } from '@/utils/handleError';
import {
  type FlatRecipeLine,
  flattenRecipe,
  MAX_RECIPE_DEPTH,
  type MealNutrients,
  type RecipeFoodLine,
  type RecipeGraph,
  type RecipeIssue,
  type RecipeNode,
  recipeReferenceGrams,
  sumFlatRecipeNutrients,
} from '@/utils/recipeGraph';
import type { RecipeTextLine } from '@/utils/recipeShareText';

export type ResolvedMealGraph = {
  meal: Meal;
  foodRows: MealFood[];
  subrecipeRows: MealSubrecipe[];
  lines: FlatRecipeLine[];
  rawGrams: number;
  referenceGrams: number;
  totalNutrients: MealNutrients;
  issues: RecipeIssue[];
};

export type ResolveMealGraphOptions = {
  allowDeletedRoot?: boolean;
  includeNutrients?: boolean;
  reportIssues?: boolean;
};

type RecipeBfsData = {
  mealsById: Map<string, Meal>;
  foodsByMealId: Map<string, MealFood[]>;
  subrecipesByMealId: Map<string, MealSubrecipe[]>;
  remainingFrontier: string[];
};

function groupByMealId<T extends { mealId: string }>(rows: readonly T[]): Map<string, T[]> {
  const grouped = new Map<string, T[]>();
  for (const row of rows) {
    const existing = grouped.get(row.mealId);
    if (existing) {
      existing.push(row);
    } else {
      grouped.set(row.mealId, [row]);
    }
  }

  return grouped;
}

/** Loads the reachable recipe graph up to {@link MAX_RECIPE_DEPTH} with one batched query round per BFS level. */
async function loadRecipeBfs(mealId: string): Promise<RecipeBfsData> {
  const live = Q.where('deleted_at', Q.eq(null));
  const mealsById = new Map<string, Meal>();
  const foodsByMealId = new Map<string, MealFood[]>();
  const subrecipesByMealId = new Map<string, MealSubrecipe[]>();
  const seen = new Set<string>([mealId]);
  let frontier = [mealId];

  for (let level = 0; frontier.length > 0 && level <= MAX_RECIPE_DEPTH; level += 1) {
    const [levelMeals, levelFoods, levelSubrecipes] = await Promise.all([
      fetchMapByIds<Meal>('meals', 'id', frontier),
      fetchByIds<MealFood>('meal_foods', 'meal_id', frontier, live),
      fetchByIds<MealSubrecipe>('meal_subrecipes', 'meal_id', frontier, live),
    ]);

    const foodsByMeal = groupByMealId(levelFoods);
    const subrecipesByMeal = groupByMealId(levelSubrecipes);
    const next: string[] = [];

    for (const id of frontier) {
      const levelMeal = levelMeals.get(id);
      if (!levelMeal) {
        continue;
      }

      mealsById.set(id, levelMeal);
      foodsByMealId.set(id, foodsByMeal.get(id) ?? []);
      const ownSubrecipes = subrecipesByMeal.get(id) ?? [];
      subrecipesByMealId.set(id, ownSubrecipes);

      for (const row of ownSubrecipes) {
        if (!seen.has(row.subrecipeMealId)) {
          seen.add(row.subrecipeMealId);
          next.push(row.subrecipeMealId);
        }
      }
    }

    frontier = next;
  }

  return { mealsById, foodsByMealId, subrecipesByMealId, remainingFrontier: frontier };
}

/** Resolves a recipe graph into flattened food lines, weights, nutrient totals, and nesting issues. */
export async function resolveMealGraph(
  mealId: string,
  options: ResolveMealGraphOptions = {}
): Promise<ResolvedMealGraph | null> {
  let meal: Meal;
  try {
    meal = await database.get<Meal>('meals').find(mealId);
  } catch {
    return null;
  }

  if (!options.allowDeletedRoot && meal.deletedAt) {
    return null;
  }

  const includeNutrients = options.includeNutrients !== false;
  const bfs = await loadRecipeBfs(mealId);
  const allFoodRows = [...bfs.foodsByMealId.values()].flat();

  const resolvedFoodLines = await Promise.all(
    allFoodRows.map(async (row): Promise<[string, RecipeFoodLine]> => {
      const [referenceGrams, nutrients] = await Promise.all([
        row.getReferenceGramWeight(),
        includeNutrients ? row.getNutrients() : Promise.resolve(undefined),
      ]);

      return [
        row.id,
        {
          foodId: row.foodId,
          amount: row.amount,
          portionId: row.portionId ?? undefined,
          referenceGrams,
          ...(nutrients ? { nutrients } : {}),
        },
      ];
    })
  );
  const foodLineByRowId = new Map(resolvedFoodLines);

  const nodes = new Map<string, RecipeNode>();
  for (const [id, levelMeal] of bfs.mealsById) {
    const ownFoods = bfs.foodsByMealId.get(id) ?? [];
    const ownSubrecipes = bfs.subrecipesByMealId.get(id) ?? [];
    nodes.set(id, {
      preparedWeightGrams: levelMeal.preparedWeightGrams,
      foodLines: ownFoods.map((row) => foodLineByRowId.get(row.id)!),
      subrecipes: ownSubrecipes.map((row) => ({
        subrecipeMealId: row.subrecipeMealId,
        amountGrams: row.amountG,
      })),
    });
  }

  const graph: RecipeGraph = nodes;
  const flat = flattenRecipe(mealId, graph);
  if (options.reportIssues && flat.issues.length > 0) {
    await handleError(
      new Error(
        `Recipe ${mealId} has unreadable nesting: ${flat.issues.map((issue) => `${issue.kind}:${issue.mealId}`).join(', ')}`
      ),
      'MealService.resolveMeal',
      { showSnackbar: false }
    );
  }

  const rootNode = nodes.get(mealId);
  const referenceGrams = rootNode ? recipeReferenceGrams(rootNode) : 0;
  const totalNutrients = sumFlatRecipeNutrients(flat.lines);

  return {
    meal,
    foodRows: bfs.foodsByMealId.get(mealId) ?? [],
    subrecipeRows: bfs.subrecipesByMealId.get(mealId) ?? [],
    lines: flat.lines,
    rawGrams: flat.rawGrams,
    referenceGrams,
    totalNutrients,
    issues: flat.issues,
  };
}

/** Loads a nested recipe's display tree with batched BFS queries and parallel gram-weight lookups. */
export async function loadRecipeTextTree(mealId: string): Promise<RecipeTextLine[]> {
  const bfs = await loadRecipeBfs(mealId);
  if (!bfs.mealsById.has(mealId)) {
    return [];
  }

  const allFoodRows = [...bfs.foodsByMealId.values()].flat();
  const [extraMeals, foodsById, referenceGrams] = await Promise.all([
    bfs.remainingFrontier.length > 0
      ? fetchMapByIds<Meal>('meals', 'id', bfs.remainingFrontier)
      : Promise.resolve(new Map<string, Meal>()),
    fetchMapByIds<Food>(
      'foods',
      'id',
      allFoodRows.map((row) => row.foodId)
    ),
    Promise.all(allFoodRows.map((row) => row.getReferenceGramWeight())),
  ]);

  for (const [id, extraMeal] of extraMeals) {
    bfs.mealsById.set(id, extraMeal);
  }

  const gramsByRowId = new Map<string, number>(
    allFoodRows.map((row, index) => [row.id, referenceGrams[index]])
  );

  const build = (currentId: string, path: readonly string[]): RecipeTextLine[] => {
    if (path.includes(currentId) || path.length > MAX_RECIPE_DEPTH) {
      return [];
    }

    if (!bfs.mealsById.has(currentId)) {
      return [];
    }

    const nextPath = [...path, currentId];
    const foodLines: RecipeTextLine[] = (bfs.foodsByMealId.get(currentId) ?? []).map((row) => ({
      kind: 'food',
      name: foodsById.get(row.foodId)?.name?.trim() ?? '',
      grams: gramsByRowId.get(row.id) ?? 0,
      enteredUnit: parseVolumeUnit(row.enteredUnit),
      enteredAmount: row.enteredAmount ?? undefined,
    }));

    const subrecipeLines: RecipeTextLine[] = (bfs.subrecipesByMealId.get(currentId) ?? []).map(
      (row) => ({
        kind: 'subrecipe',
        name: bfs.mealsById.get(row.subrecipeMealId)?.name?.trim() ?? '',
        grams: row.amountG,
        children: build(row.subrecipeMealId, nextPath),
      })
    );

    return [...foodLines, ...subrecipeLines];
  };

  return build(mealId, []);
}
