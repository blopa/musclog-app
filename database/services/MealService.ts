import { type Model, Q } from '@nozbe/watermelondb';

import { REPAIR_DESCRIPTORS } from '@/constants/database';
import { database } from '@/database/database-instance';
import { fetchSearchPage, nameSearch } from '@/database/likeSearch';
import type FoodAlias from '@/database/models/FoodAlias';
import FoodPortion from '@/database/models/FoodPortion';
import Meal from '@/database/models/Meal';
import MealFood from '@/database/models/MealFood';
import MealFoodPortion from '@/database/models/MealFoodPortion';
import MealSubrecipe from '@/database/models/MealSubrecipe';
import NutritionLog from '@/database/models/NutritionLog';
import { prepareSoftDelete } from '@/database/prepareSoftDelete';
import { fetchByIds, fetchMapByIds } from '@/database/queryByIds';
import { planFoodDensityUpdates } from '@/database/services/foodDensityUpdate';
import { type ResolvedMeal, resolveMeals } from '@/database/services/mealResolution';
import i18n from '@/lang/lang';
import { sanitizeVolumeEntry } from '@/utils/foodAmountEntry';
import { type FoodDensityUpdate } from '@/utils/foodDensity';
import { isPlausibleGramsPerMl, type VolumeEntry } from '@/utils/foodVolume';
import { handleError } from '@/utils/handleError';
import { copyMealImageFile, removeMealImageFile } from '@/utils/mealImageFiles';
import {
  longestRecipeChain,
  MAX_RECIPE_DEPTH,
  type MealNutritionBasis,
  wouldCreateCycle,
} from '@/utils/recipeGraph';

import { withRepair } from './DatabaseRepairService';

const MEAL_SUGGESTION_LOOKBACK_MS = 60 * 24 * 60 * 60 * 1000;
const NOT_ARCHIVED_CLAUSE = Q.or(
  Q.where('is_archived', Q.eq(false)),
  Q.where('is_archived', Q.eq(null))
);
const ARCHIVED_CLAUSE = Q.where('is_archived', Q.eq(true));

export type SaveMealFields = {
  name: string;
  description: string;
  imageUrl?: string | null;
  isAiGenerated?: boolean;
  isFavorite?: boolean;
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
    record.isArchived = false;
    record.createdAt = now;
  }

  if (fields.isFavorite !== undefined) {
    record.isFavorite = fields.isFavorite;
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

  edges.set(
    mealId ?? '__new__',
    subrecipeIngredients.map((ingredient) => ingredient.subrecipeMealId)
  );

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

async function copyMealImage(imageUrl: string | null | undefined): Promise<string | undefined> {
  if (!imageUrl) {
    return undefined;
  }

  if (!imageUrl.startsWith('file://')) {
    return imageUrl;
  }

  try {
    return copyMealImageFile(imageUrl);
  } catch (error) {
    handleError(error, 'MealService.duplicateMeal.copyImage', { showSnackbar: false });
    return undefined;
  }
}

export class MealService {
  static async getAllMeals(scope: 'active' | 'archived' = 'active'): Promise<Meal[]> {
    return withRepair(REPAIR_DESCRIPTORS.meals, async () => {
      return await database
        .get<Meal>('meals')
        .query(
          Q.where('deleted_at', Q.eq(null)),
          scope === 'archived' ? ARCHIVED_CLAUSE : NOT_ARCHIVED_CLAUSE
        )
        .fetch();
    });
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
      .query(Q.where('deleted_at', Q.eq(null)), Q.where('is_favorite', true), NOT_ARCHIVED_CLAUSE)
      .fetch();
  }

  static async searchMeals(searchTerm: string): Promise<Meal[]> {
    const search = nameSearch('name', searchTerm);
    if (!search) {
      return [];
    }

    const query = database
      .get<Meal>('meals')
      .query(Q.where('deleted_at', Q.eq(null)), search.condition, NOT_ARCHIVED_CLAUSE);

    return fetchSearchPage(
      query,
      undefined,
      0,
      search.needsVerification ? (meal) => search.matches(meal.name) : undefined
    );
  }

  static async getLiveMealIds(ids: string[]): Promise<ReadonlySet<string>> {
    const meals = await fetchByIds<Meal>('meals', 'id', ids, Q.where('deleted_at', Q.eq(null)));
    return new Set(meals.map((meal) => meal.id));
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
    try {
      return await withRepair(REPAIR_DESCRIPTORS.meals, async () => {
        const meal = await database.get<Meal>('meals').find(mealId);

        if (meal.deletedAt) {
          return null;
        }

        const allFoods = await meal.mealFoods.fetch();
        const foods = allFoods.filter((f) => !f.deletedAt);

        return { meal, foods };
      });
    } catch (error) {
      handleError(error, 'MealService.getMealWithFoods', {
        showSnackbar: false,
      });

      return null;
    }
  }

  static async updateMealDetails(
    mealId: string,
    details: { name?: string; description?: string; isArchived?: boolean }
  ): Promise<void> {
    await database.write(async () => {
      const meal = await database.get<Meal>('meals').find(mealId);

      if (meal.deletedAt) {
        throw new Error('Cannot update deleted meal');
      }

      await meal.update((record) => {
        record.name = details.name ?? record.name;
        record.description = details.description ?? record.description;
        if (details.isArchived !== undefined) {
          record.isArchived = details.isArchived;
        }

        record.updatedAt = Date.now();
      });
    });
  }

  static async archiveMeal(mealId: string): Promise<void> {
    const meal = await database.get<Meal>('meals').find(mealId);
    await meal.archive();
  }

  static async unarchiveMeal(mealId: string): Promise<void> {
    const meal = await database.get<Meal>('meals').find(mealId);
    await meal.unarchive();
  }

  static async deleteMeal(mealId: string): Promise<void> {
    await database.write(async (writer) => {
      const meal = await database.get<Meal>('meals').find(mealId);
      await writer.callWriter(() => meal.markAsDeleted());

      const aliases = await database
        .get<FoodAlias>('food_aliases')
        .query(Q.where('meal_id', mealId), Q.where('deleted_at', Q.eq(null)))
        .fetch();
      for (const alias of aliases) {
        await writer.callWriter(() => alias.markAsDeleted());
      }
    });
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

    const mealCollection = database.get<Meal>('meals');
    const mealFoodCollection = database.get<MealFood>('meal_foods');
    const subrecipeCollection = database.get<MealSubrecipe>('meal_subrecipes');
    const mealPortionCollection = database.get<MealFoodPortion>('meal_food_portions');
    const foodPortionCollection = database.get<FoodPortion>('food_portions');

    const [originalFoods, originalSubrecipes, originalMealPortionLinks, originalOwnedPortions] =
      await Promise.all([
        originalMeal.mealFoods.fetch(),
        originalMeal.subrecipes.fetch(),
        mealPortionCollection
          .query(Q.where('meal_id', mealId), Q.where('deleted_at', Q.eq(null)))
          .fetch(),
        foodPortionCollection
          .query(
            Q.where('owner_type', 'meal'),
            Q.where('owner_id', mealId),
            Q.where('deleted_at', Q.eq(null))
          )
          .fetch(),
      ]);
    const now = Date.now();
    const copiedImageUrl = await copyMealImage(originalMeal.imageUrl);

    const newMeal = mealCollection.prepareCreate((meal) => {
      applyMealFields(
        meal,
        {
          name: newName || i18n.t('common.copyName', { name: originalMeal.name }),
          description: originalMeal.description ?? '',
          imageUrl: copiedImageUrl,
          isAiGenerated: false,
          isFavorite: Boolean(originalMeal.isFavorite),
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

    const portionIdMap = new Map<string, string>();
    const newOwnedPortions = originalOwnedPortions
      .filter((portion) => !portion.deletedAt)
      .map((portion) => {
        const cloned = foodPortionCollection.prepareCreate((newPortion) => {
          newPortion.name = portion.name;
          newPortion.gramWeight = portion.gramWeight;
          newPortion.icon = portion.icon;
          newPortion.source = portion.source;
          newPortion.kind = portion.kind;
          newPortion.scope = portion.scope;
          newPortion.ownerType = 'meal';
          newPortion.ownerId = newMeal.id;
          newPortion.createdAt = now;
          newPortion.updatedAt = now;
        });
        portionIdMap.set(portion.id, cloned.id);
        return cloned;
      });

    const newMealPortionLinks = originalMealPortionLinks
      .filter((link) => !link.deletedAt)
      .map((link) =>
        mealPortionCollection.prepareCreate((newLink) => {
          newLink.mealId = newMeal.id;
          newLink.foodPortionId = portionIdMap.get(link.foodPortionId) ?? link.foodPortionId;
          newLink.isDefault = link.isDefault;
          newLink.createdAt = now;
          newLink.updatedAt = now;
        })
      );

    const newMealFoods = originalFoods
      .filter((mf) => !mf.deletedAt)
      .map((mf) =>
        mealFoodCollection.prepareCreate((newMealFood) => {
          newMealFood.mealId = newMeal.id;
          newMealFood.foodId = mf.foodId;
          newMealFood.amount = mf.amount;
          newMealFood.portionId = mf.portionId
            ? (portionIdMap.get(mf.portionId) ?? mf.portionId)
            : undefined;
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

    try {
      await database.write(async () => {
        await database.batch(
          newMeal,
          ...newOwnedPortions,
          ...newMealPortionLinks,
          ...newMealFoods,
          ...newSubrecipes
        );
      });
    } catch (error) {
      if (copiedImageUrl && copiedImageUrl !== originalMeal.imageUrl) {
        removeMealImageFile(copiedImageUrl);
      }

      throw error;
    }

    return newMeal;
  }

  static async createMealFromFoods(
    name: string,
    foodItems: {
      foodId: string;
      amount: number;
      portionId?: string;
      volume?: VolumeEntry;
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
      isFavorite?: boolean;
    }
  ): Promise<Meal> {
    if (foodItems.length === 0) {
      throw new Error('Cannot save meal without any food items');
    }

    const densities: FoodDensityUpdate[] = [];
    const ingredients: SaveMealFoodIngredient[] = foodItems.map((item) => {
      const volume = sanitizeVolumeEntry(item.volume);
      if (volume?.gramsPerMl !== undefined) {
        densities.push({ foodId: item.foodId, gramsPerMl: volume.gramsPerMl });
      }

      return {
        kind: 'food',
        foodId: item.foodId,
        amount: item.amount,
        portionId: item.portionId,
        enteredUnit: volume?.enteredUnit,
        enteredAmount: volume?.enteredAmount,
      };
    });

    return this.saveMeal(
      null,
      {
        name,
        description: description ?? '',
        imageUrl: options?.imageUrl,
        isAiGenerated,
        isFavorite: options?.isFavorite,
        preparedWeightGrams,
        nutritionBasis: options?.nutritionBasis ?? 'per_recipe',
        recipeServingsCount: options?.recipeServingsCount ?? 1,
        defaultPortionName: options?.defaultPortionName,
        servingGrams: options?.servingGrams,
      },
      ingredients,
      densities
    );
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
    const resolved = (await resolveMeals([mealId])).get(mealId);
    if (!resolved || resolved.meal.deletedAt) {
      return null;
    }

    if (resolved.issues.length > 0) {
      handleError(
        new Error(
          `Recipe ${mealId} has unreadable nesting: ${resolved.issues.map((issue) => `${issue.kind}:${issue.mealId}`).join(', ')}`
        ),
        'MealService.resolveMeal',
        { showSnackbar: false }
      );
    }

    return resolved;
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
