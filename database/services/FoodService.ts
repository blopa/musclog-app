import { Q } from '@nozbe/watermelondb';
import convert from 'convert';

import { findFoundationFoodExternalIds } from '@/data/foundationFoodCatalogue';
import { barcodeCondition, barcodeLookupCandidates } from '@/database/barcodeQuery';
import { MAX_QUERY_IDS } from '@/database/chunkedQuery';
import { database } from '@/database/database-instance';
import { fetchSearchPage, nameSearch, splitSafeLikeChunks } from '@/database/likeSearch';
import Food from '@/database/models/Food';
import FoodAlias from '@/database/models/FoodAlias';
import FoodFoodPortion from '@/database/models/FoodFoodPortion';
import FoodPortion from '@/database/models/FoodPortion';
import MealFood from '@/database/models/MealFood';
import { fetchByIds, fetchMapByIds } from '@/database/queryByIds';
import i18n from '@/lang/lang';
import { ProductV3 } from '@/types/openFoodFacts';
import type { AiLabelProduct } from '@/utils/aiLabelProduct';
import { cnfExternalId, type CnfProduct } from '@/utils/cnf/cnfTypes';
import {
  applyDisplayQualityToFoodRecord,
  type FoodDisplayQuality,
} from '@/utils/foodDisplayQuality';
import { isPlausibleGramsPerMl } from '@/utils/foodVolume';
import { hasCatalogueOnlyExternalId } from '@/utils/foundationFoodSeed';
import type { MicrosData } from '@/utils/microsData';
import { getMusclogQualityScores, type MusclogProduct } from '@/utils/musclogProduct';
import { getProductName } from '@/utils/openFoodFactsMapper';

import { FoodPortionService } from './FoodPortionService';
import {
  createPer100gFood,
  type FoodCreationOverrides,
  type Per100gFoodDetails,
  type Per100gNutrition,
} from './per100gFood';

const LIKE_WILDCARD_PATTERN = /[\\%_]/;

export interface FoodListFilters {
  sources?: readonly string[];
  favoritesOnly?: boolean;
  searchTerm?: string;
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

function pickBestBarcodeMatch(foods: readonly Food[], exactBarcode: string): Food {
  return [...foods].sort((a, b) => {
    const exactDiff = Number(b.barcode === exactBarcode) - Number(a.barcode === exactBarcode);
    if (exactDiff !== 0) {
      return exactDiff;
    }

    const favDiff = Number(Boolean(b.isFavorite)) - Number(Boolean(a.isFavorite));
    if (favDiff !== 0) {
      return favDiff;
    }

    const aCreated = typeof a.createdAt === 'number' ? a.createdAt : Number.MAX_SAFE_INTEGER;
    const bCreated = typeof b.createdAt === 'number' ? b.createdAt : Number.MAX_SAFE_INTEGER;
    return aCreated - bCreated;
  })[0];
}

export class FoodService {
  static async createFromV3Product(
    product: ProductV3,
    nutritionData: Per100gNutrition &
      Pick<Per100gFoodDetails, 'nutriscore' | 'ecoscore' | 'novaGroup' | 'labels'>,
    customPortion?: FoodPortion | null,
    overrides?: FoodCreationOverrides
  ): Promise<Food> {
    const { nutriscore, ecoscore, novaGroup, labels } = nutritionData;
    return createPer100gFood(
      {
        source: 'openfood',
        name: getProductName(product),
        brand: product.brands,
        barcode: product.code,
        externalId: product._id,
        imageUrl: product.image_url,
        description: (product as any).ingredients_text || undefined,
        nutriscore,
        ecoscore,
        novaGroup,
        labels,
      },
      nutritionData,
      { portion: customPortion, overrides }
    );
  }

  static async createFromUSDAProduct(
    product: any,
    nutritionData: Per100gNutrition,
    customPortion?: FoodPortion | null,
    overrides?: FoodCreationOverrides
  ): Promise<Food> {
    return createPer100gFood(
      {
        source: 'usda',
        name: product.description,
        brand: product.brandOwner || product.brandName,
        barcode: product.gtinUpc || String(product.fdcId),
        externalId: String(product.fdcId),
        description: product.ingredients || undefined,
      },
      nutritionData,
      { portion: customPortion, overrides }
    );
  }

  static async createFromCnfProduct(
    product: CnfProduct,
    nutritionData: Per100gNutrition,
    customPortion?: FoodPortion | null,
    overrides?: FoodCreationOverrides
  ): Promise<Food> {
    return createPer100gFood(
      {
        source: 'cnf',
        name: product.name,
        brand: product.groupName || undefined,
        externalId: cnfExternalId(product.foodCode),
        description: product.comment || undefined,
      },
      nutritionData,
      {
        portion: customPortion,
        overrides,
        measures: product.measures.filter(
          (measure) => measure.gramWeight > 0 && measure.gramWeight !== 100
        ),
      }
    );
  }

  static async createFromAiLabel(
    product: AiLabelProduct,
    nutritionData: Per100gNutrition,
    customPortion?: FoodPortion | null,
    overrides?: FoodCreationOverrides
  ): Promise<Food> {
    return createPer100gFood(
      {
        source: 'ai',
        isAiGenerated: true,
        name: product.product_name,
        barcode: product.code || undefined,
        description: product.ingredients_text || undefined,
      },
      nutritionData,
      { portion: customPortion, overrides, skipTakenBarcode: true }
    );
  }

  static async createFromMusclogProduct(
    product: MusclogProduct & { name: string; description?: string; [key: string]: any },
    nutritionData: Per100gNutrition,
    barcode?: string,
    overrides?: FoodCreationOverrides
  ): Promise<Food> {
    const { nutriscore, novaGroup, labels } = getMusclogQualityScores(product);
    return createPer100gFood(
      {
        source: 'musclog',
        name: product.name,
        brand: product.brand,
        barcode,
        externalId: barcode,
        description: product.description,
        nutriscore,
        novaGroup,
        labels,
      },
      nutritionData,
      { overrides }
    );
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
      micros?: MicrosData;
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
      barcode?: string;
      isFavorite?: boolean;
      micros?: MicrosData;
      gramsPerMl?: number;
      isAiGenerated?: boolean;
    }
  ): Promise<Food> {
    const trimmedName = name.trim();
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
        food.isAiGenerated = options?.isAiGenerated ?? false;
        food.name = trimmedName;
        food.brand = brand;
        food.barcode = options?.barcode?.trim() || undefined;
        food.description = description;
        food.imageUrl = options?.imageUrl;

        food.calories = Math.max(0, nutritionData.calories);
        food.protein = Math.max(0, nutritionData.protein);
        food.carbs = Math.max(0, nutritionData.carbs);
        food.fat = Math.max(0, nutritionData.fat);
        food.fiber = Math.max(0, nutritionData.fiber || 0);

        const micros: MicrosData = {
          ...nutritionData.micros,
          ...options?.micros,
          ...(nutritionData.sugar !== undefined ? { sugar: nutritionData.sugar } : {}),
          ...(nutritionData.saturatedFat !== undefined
            ? { saturatedFat: nutritionData.saturatedFat }
            : {}),
          ...(nutritionData.sodium !== undefined ? { sodium: nutritionData.sodium } : {}),
        };

        food.micros = Object.fromEntries(
          Object.entries(micros).flatMap(([key, value]) =>
            typeof value === 'number' && Number.isFinite(value) ? [[key, Math.max(0, value)]] : []
          )
        );

        food.isFavorite = Boolean(options?.isFavorite);
        food.source = 'user';
        food.nutritionBasis = nutritionBasis;
        if (isPlausibleGramsPerMl(options?.gramsPerMl)) {
          food.gramsPerMl = options.gramsPerMl;
        }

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

  static async getFoodsPaginated(
    limit: number,
    offset: number,
    filters?: FoodListFilters
  ): Promise<Food[]> {
    if (!database) {
      return [];
    }

    let query = database
      .get<Food>('foods')
      .query(
        Q.where('deleted_at', Q.eq(null)),
        Q.sortBy('created_at', Q.desc),
        Q.sortBy('id', Q.asc)
      );

    if (filters?.sources?.length) {
      query = query.extend(Q.where('source', Q.oneOf([...filters.sources])));
    }

    if (filters?.favoritesOnly) {
      query = query.extend(Q.where('is_favorite', true));
    }

    const term = filters?.searchTerm?.trim() ?? '';
    const search = nameSearch('name', term);
    if (!search) {
      return fetchSearchPage(query, limit, offset);
    }

    const ids = findFoundationFoodExternalIds(term, { includeDescription: false });
    const overflow = ids.length > MAX_QUERY_IDS;
    if (ids.length) {
      const foundation = Q.where('source', 'foundation');
      query = query.extend(
        Q.or(
          search.condition,
          overflow ? foundation : Q.and(foundation, Q.where('external_id', Q.oneOf(ids)))
        )
      );
    } else {
      query = query.extend(search.condition);
    }

    if (!overflow && !search.needsVerification) {
      return fetchSearchPage(query, limit, offset);
    }

    const foundationIds = new Set(ids);
    return fetchSearchPage(
      query,
      limit,
      offset,
      (food) =>
        search.matches(food.name) ||
        (food.source === 'foundation' && foundationIds.has(food.externalId ?? ''))
    );
  }

  static async countOwnFoods(): Promise<number> {
    if (!database) {
      return 0;
    }

    return await database
      .get<Food>('foods')
      .query(Q.where('deleted_at', Q.eq(null)), Q.where('source', Q.notEq('foundation')))
      .fetchCount();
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
      const candidates = barcodeLookupCandidates(barcode);
      if (candidates.length === 0) {
        return null;
      }

      const foods = await database
        .get<Food>('foods')
        .query(Q.where('deleted_at', Q.eq(null)), barcodeCondition(candidates))
        .fetch();

      return foods.length > 0 ? pickBestBarcodeMatch(foods, candidates[0]) : null;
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

      return foods.find((food) => !hasCatalogueOnlyExternalId(food)) ?? null;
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
      brand?: string | null;
      barcode?: string | null;
      description?: string | null;
      externalId?: string;
      isFavorite?: boolean;
      calories?: number;
      protein?: number;
      carbs?: number;
      fat?: number;
      fiber?: number;
      micros?: any;
      imageUrl?: string | null;
      source?: string;
      displayQuality?: FoodDisplayQuality;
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
          record.brand = updates.brand ?? undefined;
        }

        if (updates.barcode !== undefined) {
          record.barcode = updates.barcode ?? undefined;
        }

        if (updates.description !== undefined) {
          record.description = updates.description ?? undefined;
        }

        if (updates.externalId !== undefined) {
          record.externalId = updates.externalId;
        }

        if (updates.isFavorite !== undefined) {
          record.isFavorite = updates.isFavorite;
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

        if (updates.source !== undefined) {
          record.source = updates.source;
        }

        applyDisplayQualityToFoodRecord(record, updates.displayQuality);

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
        food.name = i18n.t('common.copyName', { name: originalFood.name });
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
        food.nutriscore = originalFood.nutriscore;
        food.ecoscore = originalFood.ecoscore;
        food.novaGroup = originalFood.novaGroup;
        food.micros = originalFood.micros;
        food.labels = originalFood.labels;
        food.isFavorite = false;
        food.source = originalFood.source;
        food.nutritionBasis = originalFood.nutritionBasis;
        food.gramsPerMl = originalFood.gramsPerMl;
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
