import { type Model, Q } from '@nozbe/watermelondb';

import { REPAIR_DESCRIPTORS } from '@/constants/database';
import { database } from '@/database/database-instance';
import Meal from '@/database/models/Meal';
import MealFood from '@/database/models/MealFood';
import MealSubrecipe from '@/database/models/MealSubrecipe';
import NutritionLog from '@/database/models/NutritionLog';
import { prepareSoftDelete } from '@/database/prepareSoftDelete';
import { fetchByIds, fetchMapByIds } from '@/database/queryByIds';
import {
  type FoodDensityUpdate,
  planFoodDensityUpdates,
} from '@/database/services/foodDensityUpdate';
import { loadRecipeTextTree, resolveMealGraph } from '@/database/services/mealResolution';
import { isPlausibleGramsPerMl } from '@/utils/foodVolume';
import { handleError } from '@/utils/handleError';
import {
  type FlatRecipeLine,
  longestRecipeChain,
  MAX_RECIPE_DEPTH,
  type MealNutrients,
  type MealNutritionBasis,
  type RecipeIssue,
  scaleMealNutrients,
  wouldCreateCycle,
  ZERO_MEAL_NUTRIENTS,
} from '@/utils/recipeGraph';
import type { RecipeTextLine } from '@/utils/recipeShareText';

import { retryAfterRepair } from './DatabaseRepairService';

export type { FoodDensityUpdate } from '@/database/services/foodDensityUpdate';
export type { MealNutrients, MealNutritionBasis } from '@/utils/recipeGraph';

const MEAL_SUGGESTION_LOOKBACK_MS = 60 * 24 * 60 * 60 * 1000;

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

export type ResolvedMeal = {
  meal: Meal;
  foodRows: MealFood[];
  subrecipeRows: MealSubrecipe[];
  lines: FlatRecipeLine[];
  rawGrams: number;
  referenceGrams: number;
  totalNutrients: MealNutrients;
  issues: RecipeIssue[];
};

export type SubrecipeSummary = {
  row: MealSubrecipe;
  meal: Meal | null;
  isDeleted: boolean;
  referenceGrams: number;
  nutrients: MealNutrients;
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

function applyMealFields(
  record: Meal,
  fields: SaveMealFields,
  now: number,
  isCreate: boolean
): void {
  if (isCreate) {
    record.isAiGenerated = fields.isAiGenerated ?? false;
    record.isFavorite = false;
    record.createdAt = now;
  }

  record.name = fields.name;
  record.description = fields.description;
  record.imageUrl = fields.imageUrl ?? undefined;
  record.preparedWeightGrams = fields.preparedWeightGrams ?? undefined;
  record.nutritionBasis = fields.nutritionBasis;
  record.recipeServingsCount = fields.recipeServingsCount;
  record.defaultPortionName = fields.defaultPortionName ?? undefined;
  record.servingGrams = fields.servingGrams ?? undefined;
  record.updatedAt = now;
}

async function assertValidNesting(
  mealId: string | null,
  subrecipeIngredients: readonly SaveMealSubrecipeIngredient[],
  liveSubrecipeRows: readonly MealSubrecipe[]
): Promise<void> {
  if (subrecipeIngredients.length === 0) {
    return;
  }

  const edges = await MealService.getLiveSubrecipeEdges();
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

function reconcileRows<
  TInput,
  TRow extends Model & { deletedAt?: number | null; updatedAt: number },
>(params: {
  inputs: readonly TInput[];
  existingRows: readonly TRow[];
  getExistingId: (input: TInput) => string | undefined;
  matchesExisting: (existing: TRow, input: TInput) => boolean;
  hasChanged: (existing: TRow, input: TInput) => boolean;
  applyUpdate: (record: TRow, input: TInput, now: number) => void;
  prepareCreate: (input: TInput, now: number) => TRow;
  now: number;
}): Model[] {
  const rowsById = new Map(params.existingRows.map((row) => [row.id, row]));
  const keptIds = new Set<string>();
  const operations: Model[] = [];

  for (const input of params.inputs) {
    const existingId = params.getExistingId(input);
    const existing = existingId ? rowsById.get(existingId) : undefined;
    if (existing && params.matchesExisting(existing, input)) {
      keptIds.add(existing.id);
      if (params.hasChanged(existing, input)) {
        operations.push(
          existing.prepareUpdate((record) => {
            params.applyUpdate(record, input, params.now);
          })
        );
      }

      continue;
    }

    operations.push(params.prepareCreate(input, params.now));
  }

  for (const row of params.existingRows) {
    if (!keptIds.has(row.id)) {
      operations.push(prepareSoftDelete(row, params.now));
    }
  }

  return operations;
}

export class MealService {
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
      nutritionBasis?: MealNutritionBasis;
      recipeServingsCount?: number;
      defaultPortionName?: string;
      servingGrams?: number;
      imageUrl?: string;
    }
  ): Promise<Meal> {
    return await database.write(async () => {
      const now = Date.now();

      return await database.get<Meal>('meals').create((meal) => {
        applyMealFields(
          meal,
          {
            name,
            description: description ?? '',
            imageUrl: options?.imageUrl,
            isAiGenerated: false,
            preparedWeightGrams,
            nutritionBasis: options?.nutritionBasis ?? 'per_recipe',
            recipeServingsCount: options?.recipeServingsCount ?? 1,
            defaultPortionName: options?.defaultPortionName,
            servingGrams: options?.servingGrams,
          },
          now,
          true
        );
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
      nutritionBasis?: MealNutritionBasis;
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
      applyMealFields(
        meal,
        {
          name: newName || `${originalMeal.name} (Copy)`,
          description: originalMeal.description ?? '',
          isAiGenerated: false,
          preparedWeightGrams: originalMeal.preparedWeightGrams,
          nutritionBasis: originalMeal.nutritionBasis ?? 'per_recipe',
          recipeServingsCount: originalMeal.recipeServingsCount ?? 1,
          defaultPortionName: originalMeal.defaultPortionName,
          servingGrams: originalMeal.servingGrams,
        },
        now,
        true
      );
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
      nutritionBasis?: MealNutritionBasis;
      recipeServingsCount?: number;
      defaultPortionName?: string;
      servingGrams?: number;
      imageUrl?: string;
    }
  ): Promise<Meal> {
    if (foodItems.length === 0) {
      throw new Error('Cannot save meal without any food items');
    }

    const meal = await this.saveMeal(
      null,
      {
        name,
        description: description ?? '',
        imageUrl: options?.imageUrl,
        isAiGenerated,
        preparedWeightGrams,
        nutritionBasis: options?.nutritionBasis ?? 'per_recipe',
        recipeServingsCount: options?.recipeServingsCount ?? 1,
        defaultPortionName: options?.defaultPortionName,
        servingGrams: options?.servingGrams,
      },
      foodItems.map((item) => ({
        kind: 'food',
        foodId: item.foodId,
        amount: item.amount,
        portionId: item.portionId,
      }))
    );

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

      const foodIngredients = ingredients.filter(
        (ingredient): ingredient is SaveMealFoodIngredient => ingredient.kind === 'food'
      );
      const subrecipeIngredients = ingredients.filter(
        (ingredient): ingredient is SaveMealSubrecipeIngredient => ingredient.kind === 'subrecipe'
      );
      await assertValidNesting(mealId, subrecipeIngredients, liveSubrecipeRows);

      let meal: Meal;
      if (existingMeal) {
        meal = existingMeal;
        operations.push(
          existingMeal.prepareUpdate((record) => {
            applyMealFields(record, fields, now, false);
          })
        );
      } else {
        meal = mealCollection.prepareCreate((record) => {
          applyMealFields(record, fields, now, true);
        });
        operations.push(meal);
      }

      operations.push(
        ...reconcileRows<SaveMealFoodIngredient, MealFood>({
          inputs: foodIngredients,
          existingRows: liveFoodRows,
          getExistingId: (ingredient) => ingredient.mealFoodId,
          matchesExisting: (existing, ingredient) => existing.foodId === ingredient.foodId,
          hasChanged: (existing, ingredient) =>
            existing.amount !== ingredient.amount ||
            !sameOptional(existing.portionId, ingredient.portionId) ||
            !sameOptional(existing.enteredUnit, ingredient.enteredUnit) ||
            !sameOptional(existing.enteredAmount, ingredient.enteredAmount),
          applyUpdate: (record, ingredient, timestamp) => {
            record.amount = ingredient.amount;
            record.portionId = ingredient.portionId ?? undefined;
            record.enteredUnit = ingredient.enteredUnit ?? undefined;
            record.enteredAmount = ingredient.enteredAmount ?? undefined;
            record.updatedAt = timestamp;
          },
          prepareCreate: (ingredient, timestamp) =>
            mealFoodCollection.prepareCreate((record) => {
              record.mealId = meal.id;
              record.foodId = ingredient.foodId;
              record.amount = ingredient.amount;
              record.portionId = ingredient.portionId ?? undefined;
              record.enteredUnit = ingredient.enteredUnit ?? undefined;
              record.enteredAmount = ingredient.enteredAmount ?? undefined;
              record.createdAt = timestamp;
              record.updatedAt = timestamp;
            }),
          now,
        }),
        ...reconcileRows<SaveMealSubrecipeIngredient, MealSubrecipe>({
          inputs: subrecipeIngredients,
          existingRows: liveSubrecipeRows,
          getExistingId: (ingredient) => ingredient.subrecipeRowId,
          matchesExisting: (existing, ingredient) =>
            existing.subrecipeMealId === ingredient.subrecipeMealId,
          hasChanged: (existing, ingredient) => existing.amountG !== ingredient.amountGrams,
          applyUpdate: (record, ingredient, timestamp) => {
            record.amountG = ingredient.amountGrams;
            record.updatedAt = timestamp;
          },
          prepareCreate: (ingredient, timestamp) =>
            subrecipeCollection.prepareCreate((record) => {
              record.mealId = meal.id;
              record.subrecipeMealId = ingredient.subrecipeMealId;
              record.amountG = ingredient.amountGrams;
              record.createdAt = timestamp;
              record.updatedAt = timestamp;
            }),
          now,
        }),
        ...(await planFoodDensityUpdates(densities, now))
      );

      await database.batch(...operations);

      return meal;
    });
  }

  static async resolveMeal(mealId: string): Promise<ResolvedMeal | null> {
    return resolveMealGraph(mealId, {
      allowDeletedRoot: false,
      includeNutrients: true,
      reportIssues: true,
    });
  }

  static async getSubrecipeSummary(row: MealSubrecipe): Promise<SubrecipeSummary> {
    const resolved = await resolveMealGraph(row.subrecipeMealId, {
      allowDeletedRoot: true,
      includeNutrients: true,
    });
    if (!resolved) {
      return {
        row,
        meal: null,
        isDeleted: true,
        referenceGrams: 0,
        nutrients: { ...ZERO_MEAL_NUTRIENTS },
      };
    }

    const scale = resolved.referenceGrams > 0 ? row.amountG / resolved.referenceGrams : 0;

    return {
      row,
      meal: resolved.meal,
      isDeleted: Boolean(resolved.meal.deletedAt),
      referenceGrams: resolved.referenceGrams,
      nutrients: scaleMealNutrients(resolved.totalNutrients, scale),
    };
  }

  static async getRecipeTextTree(mealId: string): Promise<RecipeTextLine[]> {
    return loadRecipeTextTree(mealId);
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
