import { Q } from '@nozbe/watermelondb';

import type Food from '@/database/models/Food';
import type { MicrosData } from '@/database/models/Food';
import type Meal from '@/database/models/Meal';
import type MealFood from '@/database/models/MealFood';
import type MealSubrecipe from '@/database/models/MealSubrecipe';
import { fetchByIds, fetchMapByIds } from '@/database/queryByIds';
import { parseVolumeUnit } from '@/utils/foodVolume';
import {
  type FlatRecipe,
  type FlatRecipeLine,
  flattenRecipe,
  MAX_RECIPE_DEPTH,
  type MealNutrients,
  type RecipeGraph,
  type RecipeIssue,
  type RecipeNode,
  recipeReferenceGrams,
  type RecipeTree,
  scaleMealNutrients,
  sumFlatRecipeNutrients,
  ZERO_MEAL_NUTRIENTS,
} from '@/utils/recipeGraph';
import type { RecipeTextLine } from '@/utils/recipeShareText';

export type ResolvedFoodRow = {
  row: MealFood;
  food: Food | null;
  referenceGrams: number;
  nutrients: MealNutrients;
  micros: MicrosData;
};

export type ResolvedSubrecipeRow = {
  row: MealSubrecipe;
  meal: Meal | null;
  isDeleted: boolean;
  referenceGrams: number;
  nutrients: MealNutrients;
};

export type ResolvedMeal = {
  meal: Meal;
  foods: ResolvedFoodRow[];
  subrecipes: ResolvedSubrecipeRow[];
  lines: FlatRecipeLine[];
  textLines: RecipeTextLine[];
  rawGrams: number;
  referenceGrams: number;
  totalNutrients: MealNutrients;
  issues: RecipeIssue[];
};

export type RecipeData = {
  mealsById: Map<string, Meal>;
  foodRowsByMealId: Map<string, MealFood[]>;
  subrecipeRowsByMealId: Map<string, MealSubrecipe[]>;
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

/**
 * Loads every recipe reachable from the roots, one batched query round per level.
 * A meal with rows is fully loaded; a meal one level past {@link MAX_RECIPE_DEPTH} is
 * loaded by name only, so a line cut off by the depth limit can still be labelled.
 */
export async function loadRecipeData(rootIds: readonly string[]): Promise<RecipeData> {
  const live = Q.where('deleted_at', Q.eq(null));
  const mealsById = new Map<string, Meal>();
  const foodRowsByMealId = new Map<string, MealFood[]>();
  const subrecipeRowsByMealId = new Map<string, MealSubrecipe[]>();
  const seen = new Set<string>(rootIds);
  let frontier = [...seen];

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
      foodRowsByMealId.set(id, foodsByMeal.get(id) ?? []);
      const ownSubrecipes = subrecipesByMeal.get(id) ?? [];
      subrecipeRowsByMealId.set(id, ownSubrecipes);

      for (const row of ownSubrecipes) {
        if (!seen.has(row.subrecipeMealId)) {
          seen.add(row.subrecipeMealId);
          next.push(row.subrecipeMealId);
        }
      }
    }

    frontier = next;
  }

  if (frontier.length > 0) {
    for (const [id, meal] of await fetchMapByIds<Meal>('meals', 'id', frontier)) {
      mealsById.set(id, meal);
    }
  }

  return { mealsById, foodRowsByMealId, subrecipeRowsByMealId };
}

async function resolveFoodRow(row: MealFood, food: Food | null): Promise<ResolvedFoodRow> {
  const [referenceGrams, nutrients, micros] = await Promise.all([
    row.getReferenceGramWeight(),
    row.getNutrients(),
    row.getMicros(),
  ]);

  return { row, food, referenceGrams, nutrients, micros };
}

function textLinesOf(
  tree: RecipeTree,
  data: RecipeData,
  foodViews: ReadonlyMap<string, ResolvedFoodRow>
): RecipeTextLine[] {
  const foodLines = (data.foodRowsByMealId.get(tree.mealId) ?? []).map((row): RecipeTextLine => ({
    kind: 'food',
    name: foodViews.get(row.id)?.food?.name?.trim() ?? '',
    grams: foodViews.get(row.id)?.referenceGrams ?? 0,
    enteredUnit: parseVolumeUnit(row.enteredUnit),
    enteredAmount: row.enteredAmount ?? undefined,
  }));
  const subrecipeLines = tree.children.map((child): RecipeTextLine => ({
    kind: 'subrecipe',
    name: data.mealsById.get(child.line.subrecipeMealId)?.name?.trim() ?? '',
    grams: child.line.amountGrams,
    children: child.tree ? textLinesOf(child.tree, data, foodViews) : [],
  }));

  return [...foodLines, ...subrecipeLines];
}

/**
 * Resolves recipes, deleted ones included, into flattened lines, weights, nutrient totals,
 * display lines and direct ingredient views, over data already loaded for those ids.
 * An id that matches no meal is absent from the result.
 */
export async function resolveRecipeData(
  data: RecipeData,
  ids: readonly string[]
): Promise<Map<string, ResolvedMeal>> {
  const loadedRows = [...data.foodRowsByMealId.values()].flat();
  const foodsById = await fetchMapByIds<Food>(
    'foods',
    'id',
    loadedRows.map((row) => row.foodId)
  );
  const foodViews = new Map(
    (
      await Promise.all(
        loadedRows.map((row) => resolveFoodRow(row, foodsById.get(row.foodId) ?? null))
      )
    ).map((view) => [view.row.id, view])
  );

  const graph: RecipeGraph = new Map(
    [...data.foodRowsByMealId].map(([mealId, rows]): [string, RecipeNode] => [
      mealId,
      {
        preparedWeightGrams: data.mealsById.get(mealId)?.preparedWeightGrams,
        foodLines: rows.map((row) => {
          const view = foodViews.get(row.id)!;

          return {
            foodId: row.foodId,
            amount: row.amount,
            portionId: row.portionId ?? undefined,
            referenceGrams: view.referenceGrams,
            nutrients: view.nutrients,
          };
        }),
        subrecipes: (data.subrecipeRowsByMealId.get(mealId) ?? []).map((row) => ({
          subrecipeMealId: row.subrecipeMealId,
          amountGrams: row.amountG,
        })),
      },
    ])
  );

  const flatByMealId = new Map<string, FlatRecipe>();
  const flatOf = (mealId: string): FlatRecipe => {
    let flat = flatByMealId.get(mealId);
    if (!flat) {
      flat = flattenRecipe(mealId, graph);
      flatByMealId.set(mealId, flat);
    }

    return flat;
  };

  const resolved = new Map<string, ResolvedMeal>();
  for (const id of ids) {
    const meal = data.mealsById.get(id);
    const node = graph.get(id);
    if (!meal || !node || resolved.has(id)) {
      continue;
    }

    const flat = flatOf(id);
    resolved.set(id, {
      meal,
      foods: (data.foodRowsByMealId.get(id) ?? []).map((row) => foodViews.get(row.id)!),
      subrecipes: (data.subrecipeRowsByMealId.get(id) ?? []).map((row): ResolvedSubrecipeRow => {
        const child = data.mealsById.get(row.subrecipeMealId) ?? null;
        const childNode = graph.get(row.subrecipeMealId);
        const referenceGrams = childNode ? recipeReferenceGrams(childNode) : 0;
        const childTotals = childNode
          ? sumFlatRecipeNutrients(flatOf(row.subrecipeMealId).lines)
          : ZERO_MEAL_NUTRIENTS;

        return {
          row,
          meal: child,
          isDeleted: child === null || Boolean(child.deletedAt),
          referenceGrams,
          nutrients: scaleMealNutrients(
            childTotals,
            referenceGrams > 0 ? row.amountG / referenceGrams : 0
          ),
        };
      }),
      lines: flat.lines,
      textLines: flat.tree ? textLinesOf(flat.tree, data, foodViews) : [],
      rawGrams: flat.rawGrams,
      referenceGrams: recipeReferenceGrams(node),
      totalNutrients: sumFlatRecipeNutrients(flat.lines),
      issues: flat.issues,
    });
  }

  return resolved;
}

export async function resolveMeals(ids: readonly string[]): Promise<Map<string, ResolvedMeal>> {
  return resolveRecipeData(await loadRecipeData(ids), ids);
}

export async function withMealTotals<T extends { id: string }>(
  meals: readonly T[]
): Promise<{ meal: T; totals: MealNutrients }[]> {
  const resolved = await resolveMeals(meals.map((meal) => meal.id));

  return meals.map((meal) => ({
    meal,
    totals: resolved.get(meal.id)?.totalNutrients ?? ZERO_MEAL_NUTRIENTS,
  }));
}
