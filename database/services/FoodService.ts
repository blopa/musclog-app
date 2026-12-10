import { Q } from '@nozbe/watermelondb';
import convert from 'convert';

import { findFoundationFoodExternalIds } from '@/data/foundationFoodCatalogue';
import { database } from '@/database/database-instance';
import Food, { type FoodLabels, type MicrosData } from '@/database/models/Food';
import FoodAlias from '@/database/models/FoodAlias';
import FoodFoodPortion from '@/database/models/FoodFoodPortion';
import FoodPortion from '@/database/models/FoodPortion';
import MealFood from '@/database/models/MealFood';
import { fetchByIds, fetchMapByIds } from '@/database/queryByIds';
import { ProductV3 } from '@/types/openFoodFacts';
import type { AiLabelProduct } from '@/utils/aiLabelProduct';
import { cnfExternalId, type CnfProduct } from '@/utils/cnf/cnfTypes';
import { getMusclogQualityScores, type MusclogProduct } from '@/utils/musclogProduct';
import { getProductName } from '@/utils/openFoodFactsMapper';

import { FoodPortionService } from './FoodPortionService';

const LIKE_WILDCARD_PATTERN = /[\\%_]/;

function splitSafeLikeChunks(term: string): string[] {
  return term.split(/[\\%_]+/).filter(Boolean);
}

function buildFieldLikeCondition(field: 'name' | 'description', chunks: readonly string[]) {
  if (chunks.length === 1) {
    return Q.where(field, Q.like(`%${chunks[0]}%`));
  }

  return Q.and(...chunks.map((chunk) => Q.where(field, Q.like(`%${chunk}%`))));
}

function buildTermSearchCondition(term: string, includeDescription: boolean) {
  const chunks = splitSafeLikeChunks(term);
  if (chunks.length === 0) {
    return null;
  }

  const nameCondition = buildFieldLikeCondition('name', chunks);
  if (!includeDescription) {
    return nameCondition;
  }

  return Q.or(nameCondition, buildFieldLikeCondition('description', chunks));
}

function matchesSearchTerm(food: Food, term: string, includeDescription: boolean): boolean {
  const needle = term.toLowerCase();
  if (food.name.toLowerCase().includes(needle)) {
    return true;
  }

  return Boolean(includeDescription && food.description?.toLowerCase().includes(needle));
}

export class FoodService {
  static async createFromV3Product(
    product: ProductV3,
    nutritionData: {
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
      fiber?: number;
      sugar?: number;
      saturatedFat?: number;
      sodium?: number;
      micros?: MicrosData;
      isFavorite?: boolean;
      nutriscore?: string;
      ecoscore?: string;
      novaGroup?: number;
      labels?: FoodLabels;
    },
    customPortion?: FoodPortion | null,
    externalId?: string
  ): Promise<Food> {
    const defaultPortion =
      customPortion ??
      (await FoodPortionService.createFoodPortion('100g', 100, 'scale', 'basic', {
        kind: 'mass',
        scope: 'global',
      }));

    return await database.write(async () => {
      const now = Date.now();

      const food = await database.get<Food>('foods').create((food) => {
        food.isAiGenerated = false;
        food.name = getProductName(product);
        food.brand = product.brands;
        food.barcode = product.code;
        food.externalId = externalId ?? product._id;
        food.imageUrl = product.image_url;
        food.description = (product as any).ingredients_text || undefined;

        food.calories = Math.max(0, nutritionData.calories);
        food.protein = Math.max(0, nutritionData.protein);
        food.carbs = Math.max(0, nutritionData.carbs);
        food.fat = Math.max(0, nutritionData.fat);
        food.fiber = Math.max(0, nutritionData.fiber || 0);

        const micros = {
          sugar: nutritionData.sugar,
          saturatedFat: nutritionData.saturatedFat,
          sodium: nutritionData.sodium,
          ...nutritionData.micros,
        };

        food.micros = Object.fromEntries(
          Object.entries(micros).filter(([_, value]) => value !== undefined)
        );

        food.isFavorite = nutritionData.isFavorite ?? false;
        food.source = 'openfood';
        food.nutritionBasis = 'per_100g';
        if (nutritionData.nutriscore != null) {
          food.nutriscore = nutritionData.nutriscore;
        }

        if (nutritionData.ecoscore != null) {
          food.ecoscore = nutritionData.ecoscore;
        }

        if (nutritionData.novaGroup != null) {
          food.novaGroup = nutritionData.novaGroup;
        }

        if (nutritionData.labels != null) {
          food.labels = nutritionData.labels;
        }

        food.createdAt = now;
        food.updatedAt = now;
      });

      await database.get<FoodFoodPortion>('food_food_portions').create((ffp) => {
        ffp.foodId = food.id;
        ffp.foodPortionId = defaultPortion.id;
        ffp.isDefault = true;
        ffp.createdAt = now;
        ffp.updatedAt = now;
      });

      return food;
    });
  }

  static async createFromUSDAProduct(
    product: any,
    nutritionData: {
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
      fiber?: number;
      sugar?: number;
      saturatedFat?: number;
      sodium?: number;
      micros?: MicrosData;
      isFavorite?: boolean;
    },
    customPortion?: FoodPortion | null,
    externalId?: string
  ): Promise<Food> {
    const defaultPortion =
      customPortion ??
      (await FoodPortionService.createFoodPortion('100g', 100, 'scale', 'basic', {
        kind: 'mass',
        scope: 'global',
      }));

    return await database.write(async () => {
      const now = Date.now();

      const food = await database.get<Food>('foods').create((food) => {
        food.isAiGenerated = false;
        food.name = product.description;
        food.brand = product.brandOwner || product.brandName;
        food.barcode = product.gtinUpc || String(product.fdcId);
        food.externalId = externalId ?? String(product.fdcId);
        food.description = product.ingredients || undefined;

        food.calories = Math.max(0, nutritionData.calories);
        food.protein = Math.max(0, nutritionData.protein);
        food.carbs = Math.max(0, nutritionData.carbs);
        food.fat = Math.max(0, nutritionData.fat);
        food.fiber = Math.max(0, nutritionData.fiber || 0);

        const micros = {
          sugar: nutritionData.sugar,
          saturatedFat: nutritionData.saturatedFat,
          sodium: nutritionData.sodium,
          ...nutritionData.micros,
        };

        food.micros = Object.fromEntries(
          Object.entries(micros).filter(([_, value]) => value !== undefined)
        );

        food.isFavorite = nutritionData.isFavorite ?? false;
        food.source = 'usda';
        food.nutritionBasis = 'per_100g';
        food.createdAt = now;
        food.updatedAt = now;
      });

      await database.get<FoodFoodPortion>('food_food_portions').create((ffp) => {
        ffp.foodId = food.id;
        ffp.foodPortionId = defaultPortion.id;
        ffp.isDefault = true;
        ffp.createdAt = now;
        ffp.updatedAt = now;
      });

      return food;
    });
  }

  static async createFromCnfProduct(
    product: CnfProduct,
    nutritionData: {
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
      fiber: number;
      micros: MicrosData;
      isFavorite: boolean;
    },
    customPortion?: FoodPortion | null
  ): Promise<Food> {
    const defaultPortion =
      customPortion ??
      (await FoodPortionService.createFoodPortion('100g', 100, 'scale', 'basic', {
        kind: 'mass',
        scope: 'global',
      }));

    return await database.write(async () => {
      const now = Date.now();
      const foods = database.get<Food>('foods');
      const portions = database.get<FoodPortion>('food_portions');
      const links = database.get<FoodFoodPortion>('food_food_portions');

      const food = foods.prepareCreate((record) => {
        record.isAiGenerated = false;
        record.name = product.name;
        record.brand = product.groupName || undefined;
        record.externalId = cnfExternalId(product.foodCode);
        record.description = product.comment || undefined;
        record.calories = Math.max(0, nutritionData.calories);
        record.protein = Math.max(0, nutritionData.protein);
        record.carbs = Math.max(0, nutritionData.carbs);
        record.fat = Math.max(0, nutritionData.fat);
        record.fiber = Math.max(0, nutritionData.fiber);
        record.micros = Object.fromEntries(
          Object.entries(nutritionData.micros).filter(([, value]) => value !== undefined)
        );
        record.isFavorite = nutritionData.isFavorite;
        record.source = 'cnf';
        record.nutritionBasis = 'per_100g';
        record.createdAt = now;
        record.updatedAt = now;
      });

      const link = (portionId: string, isDefault: boolean) =>
        links.prepareCreate((record) => {
          record.foodId = food.id;
          record.foodPortionId = portionId;
          record.isDefault = isDefault;
          record.createdAt = now;
          record.updatedAt = now;
        });

      const measurePortions = product.measures
        .filter((measure) => measure.gramWeight > 0 && measure.gramWeight !== 100)
        .map((measure) =>
          portions.prepareCreate((record) => {
            record.name = measure.name;
            record.gramWeight = measure.gramWeight;
            record.source = 'custom';
            record.kind = 'mass';
            record.scope = 'private';
            record.ownerType = 'food';
            record.ownerId = food.id;
            record.createdAt = now;
            record.updatedAt = now;
          })
        );

      await database.batch(
        food,
        link(defaultPortion.id, true),
        ...measurePortions,
        ...measurePortions.map((portion) => link(portion.id, false))
      );

      return food;
    });
  }

  static async createFromAiLabel(
    product: AiLabelProduct,
    nutritionData: {
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
      fiber: number;
      micros: MicrosData;
      isFavorite: boolean;
    },
    customPortion?: FoodPortion | null
  ): Promise<Food> {
    const defaultPortion =
      customPortion ??
      (await FoodPortionService.createFoodPortion('100g', 100, 'scale', 'basic', {
        kind: 'mass',
        scope: 'global',
      }));

    return await database.write(async () => {
      const now = Date.now();
      const foods = database.get<Food>('foods');
      const barcodeIsFree =
        Boolean(product.code) &&
        (await foods
          .query(Q.where('deleted_at', Q.eq(null)), Q.where('barcode', product.code!))
          .fetchCount()) === 0;

      const food = foods.prepareCreate((record) => {
        record.isAiGenerated = true;
        record.name = product.product_name;
        record.barcode = barcodeIsFree ? product.code : undefined;
        record.description = product.ingredients_text || undefined;
        record.calories = Math.max(0, nutritionData.calories);
        record.protein = Math.max(0, nutritionData.protein);
        record.carbs = Math.max(0, nutritionData.carbs);
        record.fat = Math.max(0, nutritionData.fat);
        record.fiber = Math.max(0, nutritionData.fiber);
        record.micros = nutritionData.micros;
        record.isFavorite = nutritionData.isFavorite;
        record.source = 'ai';
        record.nutritionBasis = 'per_100g';
        record.createdAt = now;
        record.updatedAt = now;
      });

      const link = database.get<FoodFoodPortion>('food_food_portions').prepareCreate((record) => {
        record.foodId = food.id;
        record.foodPortionId = defaultPortion.id;
        record.isDefault = true;
        record.createdAt = now;
        record.updatedAt = now;
      });

      await database.batch(food, link);

      return food;
    });
  }

  static async createFromMusclogProduct(
    product: MusclogProduct & { name: string; description?: string; [key: string]: any },
    nutritionData: {
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
      fiber?: number;
      sugar?: number;
      saturatedFat?: number;
      sodium?: number;
      micros?: MicrosData;
      isFavorite?: boolean;
    },
    barcode?: string
  ): Promise<Food> {
    const defaultPortion = await FoodPortionService.createFoodPortion(
      '100g',
      100,
      'scale',
      'basic',
      { kind: 'mass', scope: 'global' }
    );
    const quality = getMusclogQualityScores(product);

    return await database.write(async () => {
      const now = Date.now();

      const food = await database.get<Food>('foods').create((food) => {
        food.isAiGenerated = false;
        food.name = product.name;
        food.brand = product.brand;
        food.barcode = barcode;
        food.externalId = barcode;
        food.description = product.description;

        food.calories = Math.max(0, nutritionData.calories);
        food.protein = Math.max(0, nutritionData.protein);
        food.carbs = Math.max(0, nutritionData.carbs);
        food.fat = Math.max(0, nutritionData.fat);
        food.fiber = Math.max(0, nutritionData.fiber || 0);

        const micros = {
          sugar: nutritionData.sugar,
          saturatedFat: nutritionData.saturatedFat,
          sodium: nutritionData.sodium,
          ...nutritionData.micros,
        };

        food.micros = Object.fromEntries(
          Object.entries(micros).filter(([_, value]) => value !== undefined)
        );

        food.isFavorite = nutritionData.isFavorite ?? false;
        food.source = 'musclog';
        food.nutritionBasis = 'per_100g';

        const { nutriscore, novaGroup, labels } = quality;

        if (nutriscore != null) {
          food.nutriscore = nutriscore;
        }

        if (novaGroup != null) {
          food.novaGroup = novaGroup;
        }

        if (labels != null) {
          food.labels = labels;
        }

        food.createdAt = now;
        food.updatedAt = now;
      });

      await database.get<FoodFoodPortion>('food_food_portions').create((ffp) => {
        ffp.foodId = food.id;
        ffp.foodPortionId = defaultPortion.id;
        ffp.isDefault = true;
        ffp.createdAt = now;
        ffp.updatedAt = now;
      });

      return food;
    });
  }

  static async createCustomFood(
    name: string,
    nutritionData: {
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
      fiber?: number;
      sugar?: number;
      saturatedFat?: number;
      sodium?: number;
    },
    brand?: string,
    servingAmount: number = 100,
    servingUnit: string = 'g',
    description?: string,
    options?: {
      nutritionBasis?: 'per_100g' | 'per_serving';
      servingName?: string;
      selectedPortionIds?: string[];
      imageUrl?: string;
    }
  ): Promise<Food> {
    const nutritionBasis = options?.nutritionBasis ?? 'per_100g';
    const primarySelectedPortionId = options?.selectedPortionIds?.[0];

    let gramWeight = servingAmount;
    if (servingUnit === 'oz') {
      gramWeight = convert(servingAmount, 'oz').to('g');
    } else if (servingUnit === 'ml') {
      gramWeight = servingAmount;
    }

    let existingDefaultPortion: FoodPortion | null = null;
    if (nutritionBasis === 'per_100g') {
      if (primarySelectedPortionId) {
        existingDefaultPortion = await FoodPortionService.getPortionById(primarySelectedPortionId);
        if (existingDefaultPortion?.gramWeight == null) {
          existingDefaultPortion = null;
        }
      }

      if (!existingDefaultPortion) {
        const portionName = servingAmount === 100 && servingUnit === 'g' ? '100g' : 'Default';
        existingDefaultPortion = await FoodPortionService.createFoodPortion(
          portionName,
          gramWeight,
          undefined,
          'basic',
          { kind: 'mass', scope: 'global' }
        );
      }
    }

    return await database.write(async () => {
      const now = Date.now();

      const food = await database.get<Food>('foods').create((food) => {
        food.isAiGenerated = false;
        food.name = name;
        food.brand = brand;
        food.description = description;
        food.imageUrl = options?.imageUrl;

        food.calories = Math.max(0, nutritionData.calories);
        food.protein = Math.max(0, nutritionData.protein);
        food.carbs = Math.max(0, nutritionData.carbs);
        food.fat = Math.max(0, nutritionData.fat);
        food.fiber = Math.max(0, nutritionData.fiber || 0);

        const micros = {
          sugar: nutritionData.sugar,
          saturatedFat: nutritionData.saturatedFat,
          sodium: nutritionData.sodium,
        };

        food.micros = Object.fromEntries(
          Object.entries(micros).filter(([_, value]) => value !== undefined)
        );

        food.isFavorite = false;
        food.source = 'user';
        food.nutritionBasis = nutritionBasis;
        food.createdAt = now;
        food.updatedAt = now;
      });

      let defaultPortion: FoodPortion;
      if (nutritionBasis === 'per_serving') {
        defaultPortion = await database.get<FoodPortion>('food_portions').create((portion) => {
          portion.name = options?.servingName?.trim() || '1 serving';
          portion.source = 'custom';
          portion.kind = 'named';
          portion.scope = 'private';
          portion.ownerType = 'food';
          portion.ownerId = food.id;
          portion.createdAt = now;
          portion.updatedAt = now;
        });
      } else {
        if (!existingDefaultPortion) {
          throw new Error('Expected default mass portion for custom food');
        }

        defaultPortion = existingDefaultPortion;
      }

      await database.get<FoodFoodPortion>('food_food_portions').create((ffp) => {
        ffp.foodId = food.id;
        ffp.foodPortionId = defaultPortion.id;
        ffp.isDefault = true;
        ffp.createdAt = now;
        ffp.updatedAt = now;
      });

      for (const portionId of options?.selectedPortionIds ?? []) {
        if (portionId === defaultPortion.id) {
          continue;
        }

        await database.get<FoodFoodPortion>('food_food_portions').create((ffp) => {
          ffp.foodId = food.id;
          ffp.foodPortionId = portionId;
          ffp.isDefault = false;
          ffp.createdAt = now;
          ffp.updatedAt = now;
        });
      }

      return food;
    });
  }

  static async getAllFoods(): Promise<Food[]> {
    if (!database) {
      return [];
    }

    return await database
      .get<Food>('foods')
      .query(Q.where('deleted_at', Q.eq(null)))
      .fetch();
  }

  static async getFoodsPaginated(limit: number, offset: number): Promise<Food[]> {
    if (!database) {
      return [];
    }

    let query = database
      .get<Food>('foods')
      .query(Q.where('deleted_at', Q.eq(null)), Q.sortBy('created_at', Q.desc));

    if (offset > 0) {
      query = query.extend(Q.skip(offset), Q.take(limit));
    } else {
      query = query.extend(Q.take(limit));
    }

    return await query.fetch();
  }

  static async getFavoriteFoods(): Promise<Food[]> {
    if (!database) {
      return [];
    }

    return await database
      .get<Food>('foods')
      .query(Q.where('deleted_at', Q.eq(null)), Q.where('is_favorite', true))
      .fetch();
  }

  static async searchFoods(
    searchTerm: string,
    options: { includeDescription?: boolean; limit?: number } = {}
  ): Promise<Food[]> {
    return FoodService.searchFoodsByTerms([searchTerm], options);
  }

  private static async searchFoundationFoodCopy(
    term: string,
    includeDescription: boolean
  ): Promise<Food[]> {
    return fetchByIds<Food>(
      'foods',
      'external_id',
      findFoundationFoodExternalIds(term, { includeDescription }),
      Q.where('source', 'foundation'),
      Q.where('deleted_at', Q.eq(null))
    );
  }

  /**
   * Batched food search across multiple terms, escaping SQL LIKE wildcards (`%`, `_`, `\`) safely
   * across SQLite and LokiJS. One query per unique term, run in parallel, results merged and
   * de-duplicated by id. `limit` applies PER TERM (name order, so the cut is stable and one term
   * cannot starve another); without it every match is returned.
   */
  static async searchFoodsByTerms(
    terms: readonly string[],
    options: { includeDescription?: boolean; limit?: number } = {}
  ): Promise<Food[]> {
    if (!database) {
      return [];
    }

    const rawLimit = options.limit;
    if (rawLimit !== undefined && (!Number.isFinite(rawLimit) || rawLimit <= 0)) {
      return [];
    }

    const limit = rawLimit === undefined ? undefined : Math.floor(rawLimit);
    const includeDescription = Boolean(options.includeDescription);
    const uniqueTerms = [...new Set(terms.filter((term) => term.length > 0))];

    const perTerm = await Promise.all(
      uniqueTerms.map(async (term) => {
        const condition = buildTermSearchCondition(term, includeDescription);
        if (condition === null) {
          return [];
        }

        const rows = await database
          .get<Food>('foods')
          .query(
            Q.where('deleted_at', Q.eq(null)),
            condition,
            ...(limit === undefined ? [] : [Q.sortBy('name', Q.asc), Q.take(limit)])
          )
          .fetch();

        const stored = LIKE_WILDCARD_PATTERN.test(term)
          ? rows.filter((food) => matchesSearchTerm(food, term, includeDescription))
          : rows;
        const bundled = await FoodService.searchFoundationFoodCopy(term, includeDescription);
        const storedIds = new Set(stored.map((food) => food.id));
        const added = bundled.filter((food) => !storedIds.has(food.id));
        if (added.length === 0) {
          return stored;
        }

        const merged = [...stored, ...added];

        return limit === undefined
          ? merged
          : merged.sort((a, b) => a.name.localeCompare(b.name)).slice(0, limit);
      })
    );

    const byId = new Map<string, Food>();
    for (const food of perTerm.flat()) {
      if (!byId.has(food.id)) {
        byId.set(food.id, food);
      }
    }

    return [...byId.values()];
  }

  static async getFoodByBarcode(barcode: string): Promise<Food | null> {
    try {
      const foods = await database
        .get<Food>('foods')
        .query(Q.where('deleted_at', Q.eq(null)), Q.where('barcode', barcode))
        .fetch();

      return foods.length > 0 ? foods[0] : null;
    } catch (error) {
      return null;
    }
  }

  static async getFoodByExternalId(externalId: string): Promise<Food | null> {
    try {
      const foods = await database
        .get<Food>('foods')
        .query(Q.where('deleted_at', Q.eq(null)), Q.where('external_id', externalId))
        .fetch();

      return foods.length > 0 ? foods[0] : null;
    } catch (error) {
      return null;
    }
  }

  static getLiveFoodsByIds(foodIds: readonly string[]): Promise<Map<string, Food>> {
    return fetchMapByIds<Food>('foods', 'id', foodIds, Q.where('deleted_at', Q.eq(null)));
  }

  static async getFoodById(id: string): Promise<Food | null> {
    try {
      const food = await database.get<Food>('foods').find(id);
      return food.deletedAt ? null : food;
    } catch (error) {
      return null;
    }
  }

  static async updateFood(
    id: string,
    updates: {
      name?: string;
      brand?: string;
      barcode?: string;
      description?: string;
      externalId?: string;
      calories?: number;
      protein?: number;
      carbs?: number;
      fat?: number;
      fiber?: number;
      micros?: any;
      imageUrl?: string | null;
    }
  ): Promise<Food> {
    return await database.write(async () => {
      const food = await database.get<Food>('foods').find(id);

      if (food.deletedAt) {
        throw new Error('Cannot update deleted food');
      }

      await food.update((record) => {
        if (updates.name !== undefined) {
          record.name = updates.name;
        }

        if (updates.brand !== undefined) {
          record.brand = updates.brand;
        }

        if (updates.barcode !== undefined) {
          record.barcode = updates.barcode;
        }

        if (updates.description !== undefined) {
          record.description = updates.description;
        }

        if (updates.externalId !== undefined) {
          record.externalId = updates.externalId;
        }

        if (updates.calories !== undefined) {
          record.calories = Math.max(0, updates.calories);
        }

        if (updates.protein !== undefined) {
          record.protein = Math.max(0, updates.protein);
        }

        if (updates.carbs !== undefined) {
          record.carbs = Math.max(0, updates.carbs);
        }

        if (updates.fat !== undefined) {
          record.fat = Math.max(0, updates.fat);
        }

        if (updates.fiber !== undefined) {
          record.fiber = Math.max(0, updates.fiber);
        }

        if (updates.micros !== undefined) {
          record.micros = updates.micros;
        }

        if ('imageUrl' in updates) {
          record.imageUrl = updates.imageUrl ?? undefined;
        }

        record.updatedAt = Date.now();
      });

      return food;
    });
  }

  static async deleteFood(id: string): Promise<void> {
    return await database.write(async (writer) => {
      const food = await database.get<Food>('foods').find(id);
      await writer.callWriter(() => food.markAsDeleted());

      const mealFoods = await database
        .get<MealFood>('meal_foods')
        .query(Q.where('food_id', id), Q.where('deleted_at', Q.eq(null)))
        .fetch();
      for (const mealFood of mealFoods) {
        await writer.callWriter(() => mealFood.markAsDeleted());
      }

      const foodFoodPortions = await database
        .get<FoodFoodPortion>('food_food_portions')
        .query(Q.where('food_id', id), Q.where('deleted_at', Q.eq(null)))
        .fetch();
      for (const ffp of foodFoodPortions) {
        await writer.callWriter(() => ffp.markAsDeleted());
      }

      const aliases = await database
        .get<FoodAlias>('food_aliases')
        .query(Q.where('food_id', id), Q.where('deleted_at', Q.eq(null)))
        .fetch();
      for (const alias of aliases) {
        await writer.callWriter(() => alias.markAsDeleted());
      }
    });
  }

  static async toggleFavorite(id: string): Promise<Food> {
    const food = await database.get<Food>('foods').find(id);
    await food.toggleFavorite();
    return food;
  }

  static async duplicateFood(id: string): Promise<Food> {
    return await database.write(async () => {
      const originalFood = await database.get<Food>('foods').find(id);

      if (originalFood.deletedAt) {
        throw new Error('Cannot duplicate deleted food');
      }

      const now = Date.now();

      const foodPortions = await database
        .get<FoodFoodPortion>('food_food_portions')
        .query(Q.where('food_id', id), Q.where('deleted_at', Q.eq(null)))
        .fetch();

      const newFood = await database.get<Food>('foods').create((food) => {
        food.isAiGenerated = originalFood.isAiGenerated;
        food.name = `${originalFood.name} (Copy)`;
        food.brand = originalFood.brand;
        food.barcode = originalFood.barcode;
        food.description = originalFood.description;
        food.externalId = originalFood.externalId;
        food.imageUrl = originalFood.imageUrl;
        food.calories = originalFood.calories;
        food.protein = originalFood.protein;
        food.carbs = originalFood.carbs;
        food.fat = originalFood.fat;
        food.fiber = originalFood.fiber;
        food.micros = originalFood.micros;
        food.isFavorite = false;
        food.source = originalFood.source;
        food.createdAt = now;
        food.updatedAt = now;
      });

      for (const ffp of foodPortions) {
        await database.get<FoodFoodPortion>('food_food_portions').create((newFfp) => {
          newFfp.foodId = newFood.id;
          newFfp.foodPortionId = ffp.foodPortionId;
          newFfp.isDefault = ffp.isDefault;
          newFfp.createdAt = now;
          newFfp.updatedAt = now;
        });
      }

      return newFood;
    });
  }

  static async getFoundationFoods(limit: number = 200): Promise<Food[]> {
    if (!database) {
      return [];
    }

    return await database
      .get<Food>('foods')
      .query(Q.where('source', 'foundation'), Q.where('deleted_at', Q.eq(null)), Q.take(limit))
      .fetch();
  }

  static async getFoundationFoodsSorted(limit: number): Promise<Food[]> {
    if (!database) {
      return [];
    }

    return await database
      .get<Food>('foods')
      .query(
        Q.where('source', 'foundation'),
        Q.where('deleted_at', Q.eq(null)),
        Q.sortBy('name', Q.asc),
        Q.take(limit)
      )
      .fetch();
  }

  static async fixNegativeFiber(): Promise<void> {
    const foods = await database
      .get<Food>('foods')
      .query(Q.where('fiber', Q.lt(0)), Q.where('deleted_at', Q.eq(null)))
      .fetch();

    if (foods.length === 0) {
      return;
    }

    const now = Date.now();
    await database.write(async () => {
      await database.batch(
        ...foods.map((food) =>
          food.prepareUpdate((r) => {
            r.fiber = 0;
            r.updatedAt = now;
          })
        )
      );
    });
  }
}
