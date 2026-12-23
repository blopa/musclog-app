import { database } from '@/database/database-instance';
import type { MealType, MicrosData } from '@/database/models';
import type Food from '@/database/models/Food';
import type FoodPortion from '@/database/models/FoodPortion';
import type Meal from '@/database/models/Meal';
import type NutritionLog from '@/database/models/NutritionLog';
import type { EditedFoodOverrides } from '@/types/foodEditing';
import { isSuccessFoodDetailProductState } from '@/types/guards/openFoodFacts';
import type { ProductV3 } from '@/types/openFoodFacts';
import type { AiLabelProduct } from '@/utils/aiLabelProduct';
import { combineLocalDateAndTime, instantForDateTimeInTimezone } from '@/utils/calendarDate';
import { cnfMicrosFromNutrition } from '@/utils/cnf/cnfNutrients';
import { cnfExternalId, type CnfProduct } from '@/utils/cnf/cnfTypes';
import {
  type BarcodeSearchProduct,
  type ExternalFoodProductSource,
  type ProductDetailsQueryData,
  resolveExternalFoodSource,
} from '@/utils/externalFoodProduct';
import { deleteFoodImage, replacedLocalFoodImage } from '@/utils/foodImageFiles';
import { OPTIONAL_FOOD_TEXT_KEYS } from '@/utils/foodLogEdits';
import type { VolumeEntry } from '@/utils/foodVolume';
import { toFiniteMacro } from '@/utils/inferCaloriesFromMacros';
import type { MusclogProduct } from '@/utils/musclogProduct';
import { extractLabelsFromOFFProduct } from '@/utils/openFoodFactsMapper';
import { overrideText } from '@/utils/productIdentity';
import { getProductName } from '@/utils/productName';
import type { USDAFood } from '@/utils/usdaMapper';

import { FoodService } from './FoodService';
import type { ResolvedMeal } from './mealResolution';
import { MealService } from './MealService';
import { NutritionService } from './NutritionService';

export type FoodMealTrackingNutritionData = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  saturatedFat: number;
  sodium: number;
};

type ExternalProductContext = {
  productDetails: ProductDetailsQueryData | null | undefined;
  refetchedProductDetails: ProductDetailsQueryData | null;
  productFromSearch?: unknown;
  barcode?: string | null;
  matchedPortion: FoodPortion | null;
};

export type FoodMealTrackingActionTarget =
  | { kind: 'meal'; meal: Meal }
  | { kind: 'foodLog'; foodLog: NutritionLog }
  | {
      kind: 'existingFood';
      food: Food;
      localFood: Food | null;
      productDetails: ProductDetailsQueryData | null | undefined;
      refetchedProductDetails: ProductDetailsQueryData | null;
    }
  | ({ kind: 'externalProduct' } & ExternalProductContext);

type ExistingFoodTarget = Extract<FoodMealTrackingActionTarget, { kind: 'existingFood' }>;

export type FoodMealTrackingActionSelection = {
  selectedDate: Date;
  selectedTime: Date;
  selectedMeal: MealType;
  servingSize: number;
  isFavorite: boolean;
  mealScaleFactor: number;
  resolvedFoodServingMode: boolean | undefined;
  volume?: VolumeEntry;
};

export type FoodMealTrackingActionNutrition = {
  nutritionalData: FoodMealTrackingNutritionData;
  effectiveMicrosPer100g: MicrosData;
  editedOverrides: EditedFoodOverrides | null;
};

export type FoodMealTrackingActionInput = {
  target: FoodMealTrackingActionTarget;
  selection: FoodMealTrackingActionSelection;
  nutrition: FoodMealTrackingActionNutrition;
};

export type CreateFoodFromExternalProductInput = ExternalProductContext & {
  nutrition: FoodMealTrackingActionNutrition;
  isFavorite: boolean;
};

export type ExternalFoodUpdate = Parameters<typeof FoodService.updateFood>[1];

export type FoodMealTrackingActionResult =
  { kind: 'foodLogged' } | { kind: 'foodLogUpdated' } | { kind: 'mealLogged' };

type FoodUpdatePatch = Partial<
  Pick<
    Food,
    | 'name'
    | 'brand'
    | 'barcode'
    | 'description'
    | 'imageUrl'
    | 'calories'
    | 'protein'
    | 'carbs'
    | 'fat'
    | 'fiber'
    | 'micros'
    | 'isFavorite'
  >
>;

type MusclogExternalProduct = MusclogProduct & {
  name: string;
  description?: string;
  [key: string]: unknown;
};

type ExternalProductForSave =
  | { source: 'cnf'; product: CnfProduct }
  | { source: 'ai'; product: AiLabelProduct }
  | { source: 'musclog'; product: MusclogExternalProduct }
  | { source: 'usda'; product: USDAFood }
  | { source: 'openfood'; product: ProductV3 };

type SearchProductQuality = {
  nutriscore?: string;
  ecoscore?: string;
  novaGroup?: number;
  labels?: Food['labels'];
};

function searchProductQuality(productFromSearch: unknown): SearchProductQuality {
  if (!productFromSearch || typeof productFromSearch !== 'object') {
    return {};
  }

  const candidate = productFromSearch as {
    nutriscore?: unknown;
    ecoscore?: unknown;
    novaGroup?: unknown;
    labels?: Food['labels'];
  };

  return {
    nutriscore: typeof candidate.nutriscore === 'string' ? candidate.nutriscore : undefined,
    ecoscore: typeof candidate.ecoscore === 'string' ? candidate.ecoscore : undefined,
    novaGroup: typeof candidate.novaGroup === 'number' ? candidate.novaGroup : undefined,
    labels: candidate.labels,
  };
}

function toExternalProductForSave(
  source: ExternalFoodProductSource,
  product: unknown
): ExternalProductForSave {
  switch (source) {
    case 'cnf':
      return { source, product: product as CnfProduct };
    case 'ai':
      return { source, product: product as AiLabelProduct };
    case 'musclog':
      return { source, product: product as MusclogExternalProduct };
    case 'usda':
      return { source, product: product as USDAFood };
    case 'openfood':
      return { source, product: product as ProductV3 };
  }
}

type USDANutrient = {
  nutrientNumber?: string;
  number?: string;
  nutrient?: { number?: string };
  value?: unknown;
  amount?: unknown;
};

const DIRECT_FOOD_OVERRIDE_KEYS = [
  'name',
  'calories',
  'protein',
  'carbs',
  'fat',
  'fiber',
] as const satisfies readonly (keyof EditedFoodOverrides)[];

function pickDefined<T extends object, K extends keyof T>(
  source: T,
  keys: readonly K[]
): Partial<Pick<T, K>> {
  const out: Partial<Pick<T, K>> = {};
  for (const key of keys) {
    if (source[key] != null) {
      out[key] = source[key];
    }
  }

  return out;
}

async function removeReplacedLocalFoodImage(
  previousImage: string | undefined,
  nextImage: string | undefined
): Promise<void> {
  const replaced = replacedLocalFoodImage(previousImage, nextImage);
  if (replaced) {
    await deleteFoodImage(replaced);
  }
}

export class FoodMealTrackingActionService {
  static async trackFoodOrMeal({
    target,
    selection,
    nutrition,
  }: FoodMealTrackingActionInput): Promise<FoodMealTrackingActionResult> {
    const loggedDateTime = combineLocalDateAndTime(selection.selectedDate, selection.selectedTime);

    switch (target.kind) {
      case 'meal':
        await this.logMeal(target.meal, selection, loggedDateTime);
        return { kind: 'mealLogged' };

      case 'foodLog':
        await this.updateFoodLog(target.foodLog, selection, nutrition.editedOverrides);
        return { kind: 'foodLogUpdated' };

      case 'existingFood':
        await this.persistExistingFoodUpdates(target, selection, nutrition);
        await this.logFoodAndSettle(target.food.id, selection, loggedDateTime);
        return { kind: 'foodLogged' };

      case 'externalProduct': {
        const newFood = await this.createFoodFromExternalProduct({
          ...target,
          nutrition,
          isFavorite: selection.isFavorite,
        });
        await this.logFoodAndSettle(newFood.id, selection, loggedDateTime);
        return { kind: 'foodLogged' };
      }
    }
  }

  private static async logMeal(
    meal: Meal,
    selection: FoodMealTrackingActionSelection,
    loggedDateTime: Date
  ): Promise<void> {
    const resolved = await MealService.resolveMeal(meal.id);
    if (!resolved) {
      throw new Error('Failed to get meal foods');
    }

    await this.logResolvedMeal(
      resolved,
      selection.selectedMeal,
      selection.mealScaleFactor,
      loggedDateTime
    );

    if (selection.isFavorite !== Boolean(meal.isFavorite)) {
      await MealService.toggleMealFavorite(meal.id);
    }
  }

  static async logResolvedMeal(
    resolved: ResolvedMeal,
    mealType: MealType,
    scale: number,
    loggedDateTime: Date
  ): Promise<NutritionLog[]> {
    const { meal } = resolved;
    return NutritionService.logFoods(
      resolved.lines.map((line) => ({
        foodId: line.foodId,
        date: loggedDateTime,
        mealType,
        amount: line.amount * scale,
        portionId: line.portionId,
        groupId: meal.id,
        loggedMealName: meal.name ?? undefined,
      }))
    );
  }

  private static async updateFoodLog(
    foodLog: NutritionLog,
    selection: FoodMealTrackingActionSelection,
    foodEdits: EditedFoodOverrides | null
  ): Promise<void> {
    const timezone = foodLog.timezone;
    const dateTimestamp = instantForDateTimeInTimezone(
      selection.selectedDate,
      selection.selectedTime,
      timezone
    );

    await NutritionService.updateNutritionLog(foodLog.id, {
      amount: selection.servingSize,
      date: dateTimestamp,
      mealType: selection.selectedMeal,
      portionId: selection.resolvedFoodServingMode ? (foodLog.portionId ?? null) : null,
      timezone,
      foodEdits,
      ...(foodEdits?.isFavorite === undefined ? { isFavorite: selection.isFavorite } : undefined),
      ...(selection.volume ? { volume: selection.volume } : undefined),
    });
  }

  private static async persistExistingFoodUpdates(
    target: ExistingFoodTarget,
    selection: FoodMealTrackingActionSelection,
    nutrition: FoodMealTrackingActionNutrition
  ): Promise<void> {
    const patch = this.buildExistingFoodPatch(target, selection, nutrition);
    if (Object.keys(patch).length === 0) {
      return;
    }

    const previousImage = target.food.imageUrl;

    await database.write(async () => {
      await target.food.update((record) => {
        Object.assign(record, patch);
      });
    });

    if ('imageUrl' in patch) {
      await removeReplacedLocalFoodImage(previousImage, patch.imageUrl);
    }
  }

  private static buildExistingFoodPatch(
    target: ExistingFoodTarget,
    selection: FoodMealTrackingActionSelection,
    nutrition: FoodMealTrackingActionNutrition
  ): FoodUpdatePatch {
    const foodData = target.food;
    const patch: FoodUpdatePatch = {};
    const { editedOverrides, nutritionalData, effectiveMicrosPer100g } = nutrition;

    if (editedOverrides) {
      Object.assign(patch, pickDefined(editedOverrides, DIRECT_FOOD_OVERRIDE_KEYS));
      for (const key of OPTIONAL_FOOD_TEXT_KEYS) {
        const raw = editedOverrides[key];
        if (raw === undefined) {
          continue;
        }

        const next = overrideText(raw, undefined);
        if (next !== (foodData[key] ?? undefined)) {
          patch[key] = next;
        }
      }

      if (editedOverrides.micros != null) {
        patch.micros = effectiveMicrosPer100g;
      }
    }

    const effectiveDetails = target.refetchedProductDetails ?? target.productDetails;
    if (
      target.localFood &&
      !target.localFood.name?.trim() &&
      patch.name == null &&
      isSuccessFoodDetailProductState(effectiveDetails)
    ) {
      const { name, found } = getProductName(effectiveDetails);
      if (found) {
        patch.name = name;
      }
    }

    if (
      toFiniteMacro(foodData.calories) <= 0 &&
      toFiniteMacro(nutritionalData.calories) > 0 &&
      patch.calories == null
    ) {
      patch.calories = nutritionalData.calories;
    }

    const targetFavorite = editedOverrides?.isFavorite ?? selection.isFavorite;
    if (targetFavorite !== Boolean(foodData.isFavorite)) {
      patch.isFavorite = targetFavorite;
    }

    return patch;
  }

  static async updateExternalFood(
    food: Pick<Food, 'id' | 'imageUrl'>,
    updates: ExternalFoodUpdate
  ): Promise<Food> {
    const previousImage = food.imageUrl;
    const updated = await FoodService.updateFood(food.id, updates);

    if ('imageUrl' in updates) {
      await removeReplacedLocalFoodImage(previousImage, updates.imageUrl ?? undefined);
    }

    return updated;
  }

  static async createFoodFromExternalProduct(
    input: CreateFoodFromExternalProductInput
  ): Promise<Food> {
    const externalProduct = this.resolveExternalProductForSave(input);
    if (!externalProduct) {
      throw new Error('Product details not loaded');
    }

    const { nutrition, isFavorite } = input;
    const overrides = nutrition.editedOverrides ?? undefined;
    const effectiveIsFavorite = overrides?.isFavorite ?? isFavorite;
    const barcodeForSave = overrideText(overrides?.barcode, input.barcode || undefined);
    const productEntry = this.withScannedBarcode(externalProduct, barcodeForSave, !!overrides);

    if (productEntry.source === 'cnf') {
      return this.saveCnfProduct(productEntry.product, input);
    }

    if (productEntry.source === 'ai') {
      return FoodService.createFromAiLabel(
        productEntry.product,
        this.buildNutritionPayload(nutrition, effectiveIsFavorite),
        input.matchedPortion,
        overrides
      );
    }

    if (!nutrition.editedOverrides) {
      const existing = await this.findExistingExternalFood(productEntry, barcodeForSave);
      if (existing) {
        if (effectiveIsFavorite && !existing.isFavorite) {
          await existing.toggleFavorite();
        }

        return existing;
      }
    }

    switch (productEntry.source) {
      case 'musclog':
        return FoodService.createFromMusclogProduct(
          productEntry.product,
          this.buildNutritionPayload(nutrition, effectiveIsFavorite),
          barcodeForSave,
          overrides
        );

      case 'usda': {
        const usdaNutrition = {
          ...this.buildNutritionPayload(nutrition, effectiveIsFavorite),
          micros: {
            ...this.extractUSDARawMicros(productEntry.product),
            ...nutrition.effectiveMicrosPer100g,
          },
        };

        return FoodService.createFromUSDAProduct(
          productEntry.product,
          usdaNutrition,
          input.matchedPortion,
          overrides
        );
      }

      case 'openfood': {
        const searchQuality = searchProductQuality(input.productFromSearch);
        const v3Nutrition = {
          ...this.buildNutritionPayload(nutrition, effectiveIsFavorite),
          micros: {
            ...this.extractOFFRawNutriments(productEntry.product),
            ...nutrition.effectiveMicrosPer100g,
          },
          nutriscore:
            this.normalizeGrade(productEntry.product.nutriscore_grade) ?? searchQuality.nutriscore,
          ecoscore:
            this.normalizeGrade(productEntry.product.ecoscore_grade) ?? searchQuality.ecoscore,
          novaGroup:
            typeof productEntry.product.nova_group === 'number'
              ? productEntry.product.nova_group
              : searchQuality.novaGroup,
          labels: extractLabelsFromOFFProduct(productEntry.product) ?? searchQuality.labels,
        };

        return FoodService.createFromV3Product(
          productEntry.product,
          v3Nutrition,
          input.matchedPortion,
          overrides
        );
      }
    }
  }

  private static async findExistingExternalFood(
    entry: ExternalProductForSave,
    barcode?: string
  ): Promise<Food | null> {
    switch (entry.source) {
      case 'openfood': {
        const lookupBarcode = entry.product.code || barcode;
        if (lookupBarcode) {
          const byBarcode = await FoodService.getFoodByBarcode(String(lookupBarcode));
          if (byBarcode) {
            return byBarcode;
          }
        }

        if (typeof entry.product._id === 'string' && entry.product._id.length > 0) {
          return FoodService.getFoodByExternalId(entry.product._id);
        }

        return null;
      }

      case 'usda': {
        if (entry.product.fdcId != null) {
          const byExternalId = await FoodService.getFoodByExternalId(String(entry.product.fdcId));
          if (byExternalId) {
            return byExternalId;
          }
        }

        const lookupBarcode = entry.product.gtinUpc || barcode;
        if (lookupBarcode) {
          return FoodService.getFoodByBarcode(String(lookupBarcode));
        }

        return null;
      }

      case 'musclog': {
        if (!barcode) {
          return null;
        }

        return (
          (await FoodService.getFoodByBarcode(barcode)) ??
          (await FoodService.getFoodByExternalId(barcode))
        );
      }

      case 'cnf':
      case 'ai':
        return null;
    }
  }

  private static async saveCnfProduct(
    product: CnfProduct,
    input: CreateFoodFromExternalProductInput
  ): Promise<Food> {
    const { nutrition, isFavorite } = input;
    const effectiveIsFavorite = nutrition.editedOverrides?.isFavorite ?? isFavorite;
    if (!nutrition.editedOverrides) {
      const saved = await FoodService.getFoodByExternalId(cnfExternalId(product.foodCode));
      if (saved) {
        if (effectiveIsFavorite && !saved.isFavorite) {
          await saved.toggleFavorite();
        }

        return saved;
      }
    }

    const { calories, protein, fat, fiber } = nutrition.nutritionalData;
    const carbs = nutrition.editedOverrides?.carbs ?? nutrition.nutritionalData.carbs;
    return FoodService.createFromCnfProduct(
      product,
      {
        calories,
        protein,
        carbs,
        fat,
        fiber,
        micros: {
          ...cnfMicrosFromNutrition(product.nutrition),
          ...nutrition.editedOverrides?.micros,
        },
        isFavorite: effectiveIsFavorite,
      },
      input.matchedPortion,
      nutrition.editedOverrides ?? undefined
    );
  }

  private static resolveExternalProductForSave(
    context: ExternalProductContext
  ): ExternalProductForSave | null {
    const effectiveDetails = context.refetchedProductDetails ?? context.productDetails;

    if (isSuccessFoodDetailProductState(effectiveDetails)) {
      return toExternalProductForSave(
        resolveExternalFoodSource(effectiveDetails, null),
        effectiveDetails.product
      );
    }

    if (context.productFromSearch && typeof context.productFromSearch === 'object') {
      return toExternalProductForSave(
        resolveExternalFoodSource(null, context.productFromSearch as BarcodeSearchProduct),
        context.productFromSearch
      );
    }

    return null;
  }

  private static withScannedBarcode(
    entry: ExternalProductForSave,
    barcode: string | undefined,
    isEdited: boolean
  ): ExternalProductForSave {
    if (!barcode) {
      return entry;
    }

    switch (entry.source) {
      case 'usda':
        return entry.product.gtinUpc
          ? entry
          : { source: 'usda', product: { ...entry.product, gtinUpc: barcode } };
      case 'openfood':
        return isEdited && !entry.product.code
          ? { source: 'openfood', product: Object.assign({}, entry.product, { code: barcode }) }
          : entry;
      case 'ai':
        return isEdited && !entry.product.code
          ? { source: 'ai', product: { ...entry.product, code: barcode } }
          : entry;
      case 'cnf':
      case 'musclog':
        return entry;
    }
  }

  private static buildNutritionPayload(
    nutrition: FoodMealTrackingActionNutrition,
    isFavorite: boolean
  ) {
    return {
      calories: nutrition.nutritionalData.calories,
      protein: nutrition.nutritionalData.protein,
      carbs: nutrition.editedOverrides?.carbs ?? nutrition.nutritionalData.carbs,
      fat: nutrition.nutritionalData.fat,
      fiber: nutrition.nutritionalData.fiber,
      sugar: nutrition.nutritionalData.sugar,
      saturatedFat: nutrition.nutritionalData.saturatedFat,
      sodium: nutrition.nutritionalData.sodium,
      micros: nutrition.effectiveMicrosPer100g,
      isFavorite: nutrition.editedOverrides?.isFavorite ?? isFavorite,
    };
  }

  private static extractUSDARawMicros(product: { foodNutrients?: unknown }): MicrosData {
    const nutrients = product?.foodNutrients;
    if (!Array.isArray(nutrients)) {
      return {};
    }

    return nutrients.reduce<MicrosData>((acc, nutrient: USDANutrient) => {
      const number = nutrient.nutrientNumber || nutrient.number || nutrient.nutrient?.number;
      const value = nutrient.value ?? nutrient.amount;
      const numericValue = typeof value === 'number' ? value : Number(value);

      if (number && Number.isFinite(numericValue)) {
        acc[number] = numericValue;
      }

      return acc;
    }, {});
  }

  private static extractOFFRawNutriments(product: { nutriments?: unknown }): MicrosData {
    return product?.nutriments && typeof product.nutriments === 'object'
      ? (product.nutriments as MicrosData)
      : {};
  }

  private static normalizeGrade(value: unknown): string | undefined {
    return typeof value === 'string' && value ? value.toLowerCase() : undefined;
  }

  private static async logFoodAndSettle(
    foodId: string,
    selection: FoodMealTrackingActionSelection,
    loggedDateTime: Date
  ): Promise<void> {
    const MIN_SETTLE_MS = 100;
    await Promise.all([
      NutritionService.logFoods([
        {
          foodId,
          date: loggedDateTime,
          mealType: selection.selectedMeal,
          amount: selection.servingSize,
          volume: selection.volume,
        },
      ]),
      new Promise((resolve) => setTimeout(resolve, MIN_SETTLE_MS)),
    ]);
  }
}
