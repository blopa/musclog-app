import { type Model, Q } from '@nozbe/watermelondb';

import { REPAIR_DESCRIPTORS } from '@/constants/database';
import { database } from '@/database/database-instance';
import Food from '@/database/models/Food';
import Meal from '@/database/models/Meal';
import MealFood from '@/database/models/MealFood';
import MealSubrecipe from '@/database/models/MealSubrecipe';
import NutritionLog from '@/database/models/NutritionLog';
import { prepareSoftDelete } from '@/database/prepareSoftDelete';
import { fetchByIds, fetchMapByIds } from '@/database/queryByIds';
import { isPlausibleGramsPerMl, parseVolumeUnit } from '@/utils/foodVolume';
import { handleError } from '@/utils/handleError';
import {
  type FlatRecipeLine,
  flattenRecipe,
  longestRecipeChain,
  MAX_RECIPE_DEPTH,
  type RecipeGraph,
  type RecipeIssue,
  type RecipeNode,
  wouldCreateCycle,
} from '@/utils/recipeGraph';
import type { RecipeTextLine } from '@/utils/recipeShareText';

import { retryAfterRepair } from './DatabaseRepairService';

const MEAL_SUGGESTION_LOOKBACK_MS = 60 * 24 * 60 * 60 * 1000;

export type MealNutritionBasis = 'per_recipe' | 'per_serving' | 'per_gram';

export type SaveMealFields = {
  name: string;
  description: string;
  imageUrl?: string | null;
  isAiGenerated?: boolean;
  preparedWeightGrams?: number | null;
  nutritionBasis: MealNutritionBasis;
  recipeServingsCount: number;
  defaultPortionName?: string | null;
  servingGrams?: number | null;
};

export type SaveMealFoodIngredient = {
  kind: 'food';
  mealFoodId?: string;
  foodId: string;
  amount: number;
  portionId?: string | null;
  enteredUnit?: string | null;
  enteredAmount?: number | null;
};

export type SaveMealSubrecipeIngredient = {
  kind: 'subrecipe';
  subrecipeRowId?: string;
  subrecipeMealId: string;
  amountGrams: number;
};

export type SaveMealIngredient = SaveMealFoodIngredient | SaveMealSubrecipeIngredient;

export type FoodDensityUpdate = { foodId: string; gramsPerMl: number };

export type ResolvedMeal = {
  meal: Meal;
  foodRows: MealFood[];
  subrecipeRows: MealSubrecipe[];
  lines: FlatRecipeLine[];
  rawGrams: number;
  referenceGrams: number;
  issues: RecipeIssue[];
};

export type SubrecipeSummary = {
  row: MealSubrecipe;
  meal: Meal | null;
  isDeleted: boolean;
  referenceGrams: number;
  nutrients: { calories: number; protein: number; carbs: number; fat: number; fiber: number };
};

export class RecipeNestingError extends Error {
  readonly reason: 'cycle' | 'depth' | 'missing';

  constructor(reason: 'cycle' | 'depth' | 'missing', message: string) {
    super(message);
    this.name = 'RecipeNestingError';
    this.reason = reason;
  }
}

function sameOptional<T>(a: T | null | undefined, b: T | null | undefined): boolean {
  return (a ?? null) === (b ?? null);
}

export class MealService {
  private static validateMealFoodItems(
    foodItems: {
      foodId: string;
      amount: number;
      portionId?: string;
    }[]
  ): void {
    if (foodItems.length === 0) {
      throw new Error('Cannot save meal without any food items');
    }

    const invalidFoodItem = foodItems.find(
      (item) => !item.foodId || !Number.isFinite(item.amount) || item.amount <= 0
    );

    if (invalidFoodItem) {
      throw new Error(
        `Cannot save meal with invalid food item: foodId="${invalidFoodItem.foodId}", amount=${invalidFoodItem.amount}`
      );
    }
  }

  private static async assertMealHasExpectedFoods(
    mealId: string,
    expectedFoodCount: number,
    context: string
  ): Promise<void> {
    const savedMeal = await this.getMealWithFoods(mealId);

    if (!savedMeal) {
      throw new Error(`${context}: meal could not be reloaded after save`);
    }

    const actualFoodCount = savedMeal.foods.length;
    if (actualFoodCount === 0) {
      throw new Error(`${context}: meal was saved without any meal_food rows`);
    }

    if (actualFoodCount !== expectedFoodCount) {
      throw new Error(
        `${context}: expected ${expectedFoodCount} meal_food rows but found ${actualFoodCount}`
      );
    }
  }

  static async createMeal(
    name: string,
    description?: string,
    preparedWeightGrams?: number,
    options?: {
      nutritionBasis?: 'per_recipe' | 'per_serving' | 'per_gram';
      recipeServingsCount?: number;
      defaultPortionName?: string;
      servingGrams?: number;
      imageUrl?: string;
    }
  ): Promise<Meal> {
    return await database.write(async () => {
      const now = Date.now();

      return await database.get<Meal>('meals').create((meal) => {
        meal.isAiGenerated = false;
        meal.name = name;
        meal.description = description ?? '';
        meal.imageUrl = options?.imageUrl;
        meal.isFavorite = false;
        meal.preparedWeightGrams = preparedWeightGrams;
        meal.nutritionBasis = options?.nutritionBasis ?? 'per_recipe';
        meal.recipeServingsCount = options?.recipeServingsCount ?? 1;
        meal.defaultPortionName = options?.defaultPortionName;
        meal.servingGrams = options?.servingGrams;
        meal.createdAt = now;
        meal.updatedAt = now;
      });
    });
  }

  static async addFoodToMeal(
    mealId: string,
    foodId: string,
    amount: number,
    portionId?: string
  ): Promise<MealFood> {
    return await database.write(async () => {
      const now = Date.now();

      return await database.get<MealFood>('meal_foods').create((mealFood) => {
        mealFood.mealId = mealId;
        mealFood.foodId = foodId;
        mealFood.amount = amount;
        mealFood.portionId = portionId;
        mealFood.createdAt = now;
        mealFood.updatedAt = now;
      });
    });
  }

  static async getAllMeals(): Promise<Meal[]> {
    return this.getAllMealsInternal();
  }

  private static async getAllMealsInternal(repairAttempted = false): Promise<Meal[]> {
    try {
      return await database
        .get<Meal>('meals')
        .query(Q.where('deleted_at', Q.eq(null)))
        .fetch();
    } catch (error) {
      if (!repairAttempted) {
        const repaired = await retryAfterRepair(error, REPAIR_DESCRIPTORS.meals, () =>
          this.getAllMealsInternal(true)
        );
        if (repaired) {
          return repaired;
        }
      }

      throw error;
    }
  }

  static async getMealsPaginated(limit: number, offset: number): Promise<Meal[]> {
    let query = database
      .get<Meal>('meals')
      .query(Q.where('deleted_at', Q.eq(null)), Q.sortBy('created_at', Q.desc));

    if (limit > 0) {
      if (offset > 0) {
        query = query.extend(Q.skip(offset), Q.take(limit));
      } else {
        query = query.extend(Q.take(limit));
      }
    }

    return await query.fetch();
  }

  static async getFavoriteMeals(): Promise<Meal[]> {
    return await database
      .get<Meal>('meals')
      .query(Q.where('deleted_at', Q.eq(null)), Q.where('is_favorite', true))
      .fetch();
  }

  static async searchMeals(searchTerm: string): Promise<Meal[]> {
    return await database
      .get<Meal>('meals')
      .query(Q.where('deleted_at', Q.eq(null)), Q.where('name', Q.like(`%${searchTerm}%`)))
      .fetch();
  }

  static async getMealImageUrl(mealId: string): Promise<string | undefined> {
    try {
      const meal = await database.get<Meal>('meals').find(mealId);
      if (meal.deletedAt) {
        return undefined;
      }

      return meal.imageUrl ?? undefined;
    } catch {
      return undefined;
    }
  }

  static async getMealWithFoods(mealId: string): Promise<{ meal: Meal; foods: MealFood[] } | null> {
    return this.getMealWithFoodsInternal(mealId);
  }

  private static async getMealWithFoodsInternal(
    mealId: string,
    repairAttempted = false
  ): Promise<{ meal: Meal; foods: MealFood[] } | null> {
    try {
      const meal = await database.get<Meal>('meals').find(mealId);

      if (meal.deletedAt) {
        return null;
      }

      const allFoods = await meal.mealFoods.fetch();
      const foods = allFoods.filter((f) => !f.deletedAt);

      return { meal, foods };
    } catch (error) {
      if (!repairAttempted) {
        const repaired = await retryAfterRepair(error, REPAIR_DESCRIPTORS.meals, () =>
          this.getMealWithFoodsInternal(mealId, true)
        );

        if (repaired !== undefined) {
          return repaired;
        }
      }

      await handleError(error, 'MealService.getMealWithFoods', {
        showSnackbar: false,
      });

      return null;
    }
  }

  static async updateMeal(
    mealId: string,
    updates: {
      name?: string;
      description?: string;
      preparedWeightGrams?: number | null;
      imageUrl?: string | null;
      nutritionBasis?: 'per_recipe' | 'per_serving' | 'per_gram';
      recipeServingsCount?: number | null;
      defaultPortionName?: string | null;
      servingGrams?: number | null;
    }
  ): Promise<Meal> {
    return await database.write(async () => {
      const meal = await database.get<Meal>('meals').find(mealId);

      if (meal.deletedAt) {
        throw new Error('Cannot update deleted meal');
      }

      await meal.update((record) => {
        if (updates.name !== undefined) {
          record.name = updates.name;
        }

        if (updates.description !== undefined) {
          record.description = updates.description;
        }

        if ('imageUrl' in updates) {
          record.imageUrl = updates.imageUrl ?? undefined;
        }

        if ('preparedWeightGrams' in updates) {
          record.preparedWeightGrams = updates.preparedWeightGrams ?? undefined;
        }

        if ('nutritionBasis' in updates && updates.nutritionBasis !== undefined) {
          record.nutritionBasis = updates.nutritionBasis;
        }

        if ('recipeServingsCount' in updates) {
          record.recipeServingsCount = updates.recipeServingsCount ?? undefined;
        }

        if ('defaultPortionName' in updates) {
          record.defaultPortionName = updates.defaultPortionName ?? undefined;
        }

        if ('servingGrams' in updates) {
          record.servingGrams = updates.servingGrams ?? undefined;
        }

        record.updatedAt = Date.now();
      });

      return meal;
    });
  }

  static async updateMealFoodAmount(mealFoodId: string, amount: number): Promise<MealFood> {
    return await database.write(async (writer) => {
      const mealFood = await database.get<MealFood>('meal_foods').find(mealFoodId);

      if (mealFood.deletedAt) {
        throw new Error('Cannot update deleted meal food');
      }

      await writer.callWriter(() => mealFood.updateAmount(amount));

      return mealFood;
    });
  }

  static async removeFoodsFromMeal(mealFoodIds: readonly string[]): Promise<void> {
    if (mealFoodIds.length === 0) {
      return;
    }

    await database.write(async () => {
      const mealFoods = await fetchByIds<MealFood>(
        'meal_foods',
        'id',
        mealFoodIds,
        Q.where('deleted_at', Q.eq(null))
      );
      if (mealFoods.length === 0) {
        return;
      }

      const now = Date.now();
      await database.batch(...mealFoods.map((mealFood) => prepareSoftDelete(mealFood, now)));
    });
  }

  static async deleteMeal(mealId: string): Promise<void> {
    const meal = await database.get<Meal>('meals').find(mealId);
    await meal.markAsDeleted();
  }

  static async toggleMealFavorite(mealId: string): Promise<Meal> {
    const meal = await database.get<Meal>('meals').find(mealId);
    await meal.toggleFavorite();
    return meal;
  }

  static async duplicateMeal(mealId: string, newName?: string): Promise<Meal> {
    const originalMeal = await database.get<Meal>('meals').find(mealId);

    if (originalMeal.deletedAt) {
      throw new Error('Cannot duplicate deleted meal');
    }

    const [originalFoods, originalSubrecipes] = await Promise.all([
      originalMeal.mealFoods.fetch(),
      originalMeal.subrecipes.fetch(),
    ]);
    const now = Date.now();
    const mealCollection = database.get<Meal>('meals');
    const mealFoodCollection = database.get<MealFood>('meal_foods');
    const subrecipeCollection = database.get<MealSubrecipe>('meal_subrecipes');

    const newMeal = mealCollection.prepareCreate((meal) => {
      meal.isAiGenerated = false;
      meal.name = newName || `${originalMeal.name} (Copy)`;
      meal.description = originalMeal.description;
      meal.isFavorite = false;
      meal.preparedWeightGrams = originalMeal.preparedWeightGrams;
      meal.nutritionBasis = originalMeal.nutritionBasis;
      meal.recipeServingsCount = originalMeal.recipeServingsCount;
      meal.defaultPortionName = originalMeal.defaultPortionName;
      meal.servingGrams = originalMeal.servingGrams;
      meal.createdAt = now;
      meal.updatedAt = now;
    });

    const newMealFoods = originalFoods
      .filter((mf) => !mf.deletedAt)
      .map((mf) =>
        mealFoodCollection.prepareCreate((newMealFood) => {
          newMealFood.mealId = newMeal.id;
          newMealFood.foodId = mf.foodId;
          newMealFood.amount = mf.amount;
          newMealFood.portionId = mf.portionId;
          newMealFood.enteredUnit = mf.enteredUnit;
          newMealFood.enteredAmount = mf.enteredAmount;
          newMealFood.createdAt = now;
          newMealFood.updatedAt = now;
        })
      );

    const newSubrecipes = originalSubrecipes
      .filter((row) => !row.deletedAt)
      .map((row) =>
        subrecipeCollection.prepareCreate((newRow) => {
          newRow.mealId = newMeal.id;
          newRow.subrecipeMealId = row.subrecipeMealId;
          newRow.amountG = row.amountG;
          newRow.createdAt = now;
          newRow.updatedAt = now;
        })
      );

    await database.write(async () => {
      await database.batch(newMeal, ...newMealFoods, ...newSubrecipes);
    });
    return newMeal;
  }

  static async createMealFromFoods(
    name: string,
    foodItems: {
      foodId: string;
      amount: number;
      portionId?: string;
    }[],
    description?: string,
    isAiGenerated = false,
    preparedWeightGrams?: number,
    options?: {
      nutritionBasis?: 'per_recipe' | 'per_serving' | 'per_gram';
      recipeServingsCount?: number;
      defaultPortionName?: string;
      servingGrams?: number;
      imageUrl?: string;
    }
  ): Promise<Meal> {
    this.validateMealFoodItems(foodItems);

    const now = Date.now();
    const mealCollection = database.get<Meal>('meals');
    const mealFoodCollection = database.get<MealFood>('meal_foods');

    const meal = mealCollection.prepareCreate((mealRecord) => {
      mealRecord.isAiGenerated = isAiGenerated;
      mealRecord.name = name;
      mealRecord.description = description ?? '';
      mealRecord.imageUrl = options?.imageUrl;
      mealRecord.isFavorite = false;
      mealRecord.preparedWeightGrams = preparedWeightGrams;
      mealRecord.nutritionBasis = options?.nutritionBasis ?? 'per_recipe';
      mealRecord.recipeServingsCount = options?.recipeServingsCount ?? 1;
      mealRecord.defaultPortionName = options?.defaultPortionName;
      mealRecord.servingGrams = options?.servingGrams;
      mealRecord.createdAt = now;
      mealRecord.updatedAt = now;
    });

    const mealFoods = foodItems.map((foodItem) =>
      mealFoodCollection.prepareCreate((mealFood) => {
        mealFood.mealId = meal.id;
        mealFood.foodId = foodItem.foodId;
        mealFood.amount = foodItem.amount;
        mealFood.portionId = foodItem.portionId;
        mealFood.createdAt = now;
        mealFood.updatedAt = now;
      })
    );

    await database.write(async () => {
      await database.batch(meal, ...mealFoods);
    });

    await this.assertMealHasExpectedFoods(
      meal.id,
      foodItems.length,
      'MealService.createMealFromFoods'
    );

    return meal;
  }

  private static validateSaveIngredients(ingredients: readonly SaveMealIngredient[]): void {
    if (ingredients.length === 0) {
      throw new Error('Cannot save meal without any ingredients');
    }

    for (const ingredient of ingredients) {
      if (ingredient.kind === 'food') {
        if (!ingredient.foodId || !Number.isFinite(ingredient.amount) || ingredient.amount <= 0) {
          throw new Error(
            `Cannot save meal with invalid food item: foodId="${ingredient.foodId}", amount=${ingredient.amount}`
          );
        }

        continue;
      }

      if (
        !ingredient.subrecipeMealId ||
        !Number.isFinite(ingredient.amountGrams) ||
        ingredient.amountGrams <= 0
      ) {
        throw new Error(
          `Cannot save meal with invalid recipe item: mealId="${ingredient.subrecipeMealId}", amount=${ingredient.amountGrams}`
        );
      }
    }
  }

  static async getLiveSubrecipeEdges(): Promise<Map<string, string[]>> {
    const rows = await database
      .get<MealSubrecipe>('meal_subrecipes')
      .query(Q.where('deleted_at', Q.eq(null)))
      .fetch();
    const edges = new Map<string, string[]>();
    for (const row of rows) {
      edges.set(row.mealId, [...(edges.get(row.mealId) ?? []), row.subrecipeMealId]);
    }

    return edges;
  }

  static async saveMeal(
    mealId: string | null,
    fields: SaveMealFields,
    ingredients: readonly SaveMealIngredient[],
    densities: readonly FoodDensityUpdate[] = []
  ): Promise<Meal> {
    this.validateSaveIngredients(ingredients);
    for (const density of densities) {
      if (!isPlausibleGramsPerMl(density.gramsPerMl)) {
        throw new Error(`Cannot save an implausible density for food ${density.foodId}`);
      }
    }

    return await database.write(async () => {
      const now = Date.now();
      const mealCollection = database.get<Meal>('meals');
      const mealFoodCollection = database.get<MealFood>('meal_foods');
      const subrecipeCollection = database.get<MealSubrecipe>('meal_subrecipes');
      const operations: Model[] = [];

      let existingMeal: Meal | null = null;
      let liveFoodRows: MealFood[] = [];
      let liveSubrecipeRows: MealSubrecipe[] = [];
      if (mealId) {
        existingMeal = await mealCollection.find(mealId);
        if (existingMeal.deletedAt) {
          throw new Error('Cannot update deleted meal');
        }

        const [foodRows, subrecipeRows] = await Promise.all([
          existingMeal.mealFoods.fetch(),
          existingMeal.subrecipes.fetch(),
        ]);
        liveFoodRows = foodRows.filter((row) => !row.deletedAt);
        liveSubrecipeRows = subrecipeRows.filter((row) => !row.deletedAt);
      }

      const subrecipeIngredients = ingredients.filter(
        (ingredient): ingredient is SaveMealSubrecipeIngredient => ingredient.kind === 'subrecipe'
      );
      if (subrecipeIngredients.length > 0) {
        const edges = await this.getLiveSubrecipeEdges();
        if (mealId) {
          edges.delete(mealId);
        }

        const alreadyLinked = new Set(liveSubrecipeRows.map((row) => row.subrecipeMealId));
        const candidateMeals = await fetchMapByIds<Meal>(
          'meals',
          'id',
          subrecipeIngredients.map((ingredient) => ingredient.subrecipeMealId)
        );
        for (const ingredient of subrecipeIngredients) {
          const candidate = candidateMeals.get(ingredient.subrecipeMealId);
          if (!candidate || (candidate.deletedAt && !alreadyLinked.has(candidate.id))) {
            throw new RecipeNestingError('missing', 'The recipe to add no longer exists');
          }

          if (mealId && wouldCreateCycle(mealId, ingredient.subrecipeMealId, edges)) {
            throw new RecipeNestingError('cycle', 'A recipe cannot contain itself');
          }
        }

        if (mealId) {
          edges.set(
            mealId,
            subrecipeIngredients.map((ingredient) => ingredient.subrecipeMealId)
          );
        }

        if (longestRecipeChain(edges) > MAX_RECIPE_DEPTH) {
          throw new RecipeNestingError('depth', 'Recipes are nested too deeply');
        }
      }

      let meal: Meal;
      if (existingMeal) {
        meal = existingMeal;
        operations.push(
          existingMeal.prepareUpdate((record) => {
            record.name = fields.name;
            record.description = fields.description;
            record.imageUrl = fields.imageUrl ?? undefined;
            record.preparedWeightGrams = fields.preparedWeightGrams ?? undefined;
            record.nutritionBasis = fields.nutritionBasis;
            record.recipeServingsCount = fields.recipeServingsCount;
            record.defaultPortionName = fields.defaultPortionName ?? undefined;
            record.servingGrams = fields.servingGrams ?? undefined;
            record.updatedAt = now;
          })
        );
      } else {
        meal = mealCollection.prepareCreate((record) => {
          record.isAiGenerated = fields.isAiGenerated ?? false;
          record.name = fields.name;
          record.description = fields.description;
          record.imageUrl = fields.imageUrl ?? undefined;
          record.isFavorite = false;
          record.preparedWeightGrams = fields.preparedWeightGrams ?? undefined;
          record.nutritionBasis = fields.nutritionBasis;
          record.recipeServingsCount = fields.recipeServingsCount;
          record.defaultPortionName = fields.defaultPortionName ?? undefined;
          record.servingGrams = fields.servingGrams ?? undefined;
          record.createdAt = now;
          record.updatedAt = now;
        });
        operations.push(meal);
      }

      const foodRowsById = new Map(liveFoodRows.map((row) => [row.id, row]));
      const keptFoodRows = new Set<string>();
      for (const ingredient of ingredients) {
        if (ingredient.kind !== 'food') {
          continue;
        }

        const existing = ingredient.mealFoodId
          ? foodRowsById.get(ingredient.mealFoodId)
          : undefined;
        if (existing && existing.foodId === ingredient.foodId) {
          keptFoodRows.add(existing.id);
          const changed =
            existing.amount !== ingredient.amount ||
            !sameOptional(existing.portionId, ingredient.portionId) ||
            !sameOptional(existing.enteredUnit, ingredient.enteredUnit) ||
            !sameOptional(existing.enteredAmount, ingredient.enteredAmount);
          if (changed) {
            operations.push(
              existing.prepareUpdate((record) => {
                record.amount = ingredient.amount;
                record.portionId = ingredient.portionId ?? undefined;
                record.enteredUnit = ingredient.enteredUnit ?? undefined;
                record.enteredAmount = ingredient.enteredAmount ?? undefined;
                record.updatedAt = now;
              })
            );
          }

          continue;
        }

        operations.push(
          mealFoodCollection.prepareCreate((record) => {
            record.mealId = meal.id;
            record.foodId = ingredient.foodId;
            record.amount = ingredient.amount;
            record.portionId = ingredient.portionId ?? undefined;
            record.enteredUnit = ingredient.enteredUnit ?? undefined;
            record.enteredAmount = ingredient.enteredAmount ?? undefined;
            record.createdAt = now;
            record.updatedAt = now;
          })
        );
      }

      for (const row of liveFoodRows) {
        if (!keptFoodRows.has(row.id)) {
          operations.push(prepareSoftDelete(row, now));
        }
      }

      const subrecipeRowsById = new Map(liveSubrecipeRows.map((row) => [row.id, row]));
      const keptSubrecipeRows = new Set<string>();
      for (const ingredient of subrecipeIngredients) {
        const existing = ingredient.subrecipeRowId
          ? subrecipeRowsById.get(ingredient.subrecipeRowId)
          : undefined;
        if (existing && existing.subrecipeMealId === ingredient.subrecipeMealId) {
          keptSubrecipeRows.add(existing.id);
          if (existing.amountG !== ingredient.amountGrams) {
            operations.push(
              existing.prepareUpdate((record) => {
                record.amountG = ingredient.amountGrams;
                record.updatedAt = now;
              })
            );
          }

          continue;
        }

        operations.push(
          subrecipeCollection.prepareCreate((record) => {
            record.mealId = meal.id;
            record.subrecipeMealId = ingredient.subrecipeMealId;
            record.amountG = ingredient.amountGrams;
            record.createdAt = now;
            record.updatedAt = now;
          })
        );
      }

      for (const row of liveSubrecipeRows) {
        if (!keptSubrecipeRows.has(row.id)) {
          operations.push(prepareSoftDelete(row, now));
        }
      }

      if (densities.length > 0) {
        const foods = await fetchMapByIds<Food>(
          'foods',
          'id',
          densities.map((density) => density.foodId),
          Q.where('deleted_at', Q.eq(null))
        );
        for (const density of densities) {
          const food = foods.get(density.foodId);
          if (food && food.gramsPerMl !== density.gramsPerMl) {
            operations.push(
              food.prepareUpdate((record) => {
                record.gramsPerMl = density.gramsPerMl;
                record.updatedAt = now;
              })
            );
          }
        }
      }

      await database.batch(...operations);

      return meal;
    });
  }

  static async resolveMeal(mealId: string): Promise<ResolvedMeal | null> {
    let meal: Meal;
    try {
      meal = await database.get<Meal>('meals').find(mealId);
    } catch {
      return null;
    }

    if (meal.deletedAt) {
      return null;
    }

    const live = Q.where('deleted_at', Q.eq(null));
    const nodes = new Map<string, RecipeNode>();
    const seen = new Set<string>([mealId]);
    let foodRows: MealFood[] = [];
    let subrecipeRows: MealSubrecipe[] = [];
    let frontier = [mealId];

    for (let level = 0; frontier.length > 0 && level <= MAX_RECIPE_DEPTH; level += 1) {
      const [levelMeals, levelFoods, levelSubrecipes] = await Promise.all([
        fetchMapByIds<Meal>('meals', 'id', frontier),
        fetchByIds<MealFood>('meal_foods', 'meal_id', frontier, live),
        fetchByIds<MealSubrecipe>('meal_subrecipes', 'meal_id', frontier, live),
      ]);

      const foodsByMeal = new Map<string, MealFood[]>();
      for (const row of levelFoods) {
        foodsByMeal.set(row.mealId, [...(foodsByMeal.get(row.mealId) ?? []), row]);
      }

      const subrecipesByMeal = new Map<string, MealSubrecipe[]>();
      for (const row of levelSubrecipes) {
        subrecipesByMeal.set(row.mealId, [...(subrecipesByMeal.get(row.mealId) ?? []), row]);
      }

      const next: string[] = [];
      for (const id of frontier) {
        const levelMeal = levelMeals.get(id);
        if (!levelMeal) {
          continue;
        }

        const ownFoods = foodsByMeal.get(id) ?? [];
        const ownSubrecipes = subrecipesByMeal.get(id) ?? [];
        if (id === mealId) {
          foodRows = ownFoods;
          subrecipeRows = ownSubrecipes;
        }

        const foodLines: RecipeNode['foodLines'] = await Promise.all(
          ownFoods.map(async (row) => ({
            foodId: row.foodId,
            amount: row.amount,
            portionId: row.portionId ?? undefined,
            referenceGrams: await row.getReferenceGramWeight(),
          }))
        );
        nodes.set(id, {
          preparedWeightGrams: levelMeal.preparedWeightGrams,
          foodLines,
          subrecipes: ownSubrecipes.map((row) => ({
            subrecipeMealId: row.subrecipeMealId,
            amountGrams: row.amountG,
          })),
        });

        for (const row of ownSubrecipes) {
          if (!seen.has(row.subrecipeMealId)) {
            seen.add(row.subrecipeMealId);
            next.push(row.subrecipeMealId);
          }
        }
      }

      frontier = next;
    }

    const graph: RecipeGraph = nodes;
    const flat = flattenRecipe(mealId, graph);
    if (flat.issues.length > 0) {
      await handleError(
        new Error(
          `Recipe ${mealId} has unreadable nesting: ${flat.issues.map((issue) => `${issue.kind}:${issue.mealId}`).join(', ')}`
        ),
        'MealService.resolveMeal',
        { showSnackbar: false }
      );
    }

    const prepared = meal.preparedWeightGrams;
    const referenceGrams = prepared != null && prepared > 0 ? prepared : flat.rawGrams;

    return {
      meal,
      foodRows,
      subrecipeRows,
      lines: flat.lines,
      rawGrams: flat.rawGrams,
      referenceGrams,
      issues: flat.issues,
    };
  }

  static async getSubrecipeSummary(row: MealSubrecipe): Promise<SubrecipeSummary> {
    const meal = await database
      .get<Meal>('meals')
      .find(row.subrecipeMealId)
      .catch(() => null);
    if (!meal) {
      return {
        row,
        meal: null,
        isDeleted: true,
        referenceGrams: 0,
        nutrients: { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 },
      };
    }

    const [totals, referenceGrams] = await Promise.all([
      meal.getTotalNutrients(),
      meal.getReferenceGrams(),
    ]);
    const scale = referenceGrams > 0 ? row.amountG / referenceGrams : 0;

    return {
      row,
      meal,
      isDeleted: Boolean(meal.deletedAt),
      referenceGrams,
      nutrients: {
        calories: totals.calories * scale,
        protein: totals.protein * scale,
        carbs: totals.carbs * scale,
        fat: totals.fat * scale,
        fiber: totals.fiber * scale,
      },
    };
  }

  static async getRecipeTextTree(
    mealId: string,
    path: readonly string[] = []
  ): Promise<RecipeTextLine[]> {
    if (path.includes(mealId) || path.length >= MAX_RECIPE_DEPTH) {
      return [];
    }

    const meal = await database
      .get<Meal>('meals')
      .find(mealId)
      .catch(() => null);
    if (!meal) {
      return [];
    }

    const [foodRows, subrecipeRows] = await Promise.all([
      meal.mealFoods.fetch(),
      meal.subrecipes.fetch(),
    ]);
    const lines: RecipeTextLine[] = [];
    for (const row of foodRows.filter((item) => !item.deletedAt)) {
      const food = await row.food;
      lines.push({
        kind: 'food',
        name: food?.name?.trim() ?? '',
        grams: await row.getReferenceGramWeight(),
        enteredUnit: parseVolumeUnit(row.enteredUnit),
        enteredAmount: row.enteredAmount ?? undefined,
      });
    }

    for (const row of subrecipeRows.filter((item) => !item.deletedAt)) {
      const sub = await database
        .get<Meal>('meals')
        .find(row.subrecipeMealId)
        .catch(() => null);
      lines.push({
        kind: 'subrecipe',
        name: sub?.name?.trim() ?? '',
        grams: row.amountG,
        children: await this.getRecipeTextTree(row.subrecipeMealId, [...path, mealId]),
      });
    }

    return lines;
  }

  static async getRecipesUsing(mealId: string): Promise<Meal[]> {
    const rows = await database
      .get<MealSubrecipe>('meal_subrecipes')
      .query(Q.where('subrecipe_meal_id', mealId), Q.where('deleted_at', Q.eq(null)))
      .fetch();
    const parentIds = [...new Set(rows.map((row) => row.mealId))];

    return fetchByIds<Meal>('meals', 'id', parentIds, Q.where('deleted_at', Q.eq(null)));
  }

  static async getSubrecipeCandidates(parentMealId: string | null): Promise<Meal[]> {
    const [meals, edges] = await Promise.all([this.getAllMeals(), this.getLiveSubrecipeEdges()]);

    return meals.filter((meal) => {
      if (!parentMealId) {
        return true;
      }

      return !wouldCreateCycle(parentMealId, meal.id, edges);
    });
  }

  static async getMealSuggestions(limit: number = 5): Promise<Meal[]> {
    const candidateMeals = (await this.getAllMeals()).filter((meal) => !meal.isFavorite);
    if (candidateMeals.length === 0) {
      return [];
    }

    const logs = await fetchByIds<NutritionLog>(
      'nutrition_logs',
      'logged_meal_name',
      candidateMeals.map((meal) => meal.name).filter((name): name is string => Boolean(name)),
      Q.where('deleted_at', Q.eq(null)),
      Q.where('date', Q.gte(Date.now() - MEAL_SUGGESTION_LOOKBACK_MS))
    );

    const occurrencesByMealName = new Map<string, Set<string>>();
    for (const log of logs) {
      if (!log.loggedMealName) {
        continue;
      }

      const occurrences = occurrencesByMealName.get(log.loggedMealName) ?? new Set<string>();
      occurrences.add(log.groupId ?? `log:${log.id}`);
      occurrencesByMealName.set(log.loggedMealName, occurrences);
    }

    const timesLogged = (meal: Meal): number =>
      meal.name ? (occurrencesByMealName.get(meal.name)?.size ?? 0) : 0;

    return [...candidateMeals]
      .sort((a, b) => timesLogged(b) - timesLogged(a) || b.createdAt - a.createdAt)
      .slice(0, limit);
  }
}
