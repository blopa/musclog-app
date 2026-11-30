import { Q } from '@nozbe/watermelondb';

import { REPAIR_DESCRIPTORS } from '@/constants/database';
import { database } from '@/database/database-instance';
import Meal from '@/database/models/Meal';
import MealFood from '@/database/models/MealFood';
import NutritionLog from '@/database/models/NutritionLog';
import { prepareSoftDelete } from '@/database/prepareSoftDelete';
import { fetchByIds } from '@/database/queryByIds';
import { handleError } from '@/utils/handleError';

import { retryAfterRepair } from './DatabaseRepairService';

const MEAL_SUGGESTION_LOOKBACK_MS = 60 * 24 * 60 * 60 * 1000;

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

    const originalFoods = await originalMeal.mealFoods.fetch();
    const now = Date.now();
    const mealCollection = database.get<Meal>('meals');
    const mealFoodCollection = database.get<MealFood>('meal_foods');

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
          newMealFood.createdAt = now;
          newMealFood.updatedAt = now;
        })
      );

    await database.write(async () => {
      await database.batch(newMeal, ...newMealFoods);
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
