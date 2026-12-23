import { database } from '@/database/database-instance';
import type { MealType, MicrosData } from '@/database/models';
import type Food from '@/database/models/Food';
import type FoodPortion from '@/database/models/FoodPortion';
import type Meal from '@/database/models/Meal';
import type NutritionLog from '@/database/models/NutritionLog';
import type { EditedFoodOverrides } from '@/types/foodEditing';
import { isSuccessFoodDetailProductState } from '@/types/guards/openFoodFacts';
import type { AiLabelProduct } from '@/utils/aiLabelProduct';
import { combineLocalDateAndTime, instantForDateTimeInTimezone } from '@/utils/calendarDate';
import { cnfMicrosFromNutrition } from '@/utils/cnf/cnfNutrients';
import { cnfExternalId, type CnfProduct } from '@/utils/cnf/cnfTypes';
import {
  type ExternalFoodProductSource,
  type ProductDetailsQueryData,
  resolveExternalFoodSource,
} from '@/utils/externalFoodProduct';
import type { VolumeEntry } from '@/utils/foodVolume';
import { toFiniteMacro } from '@/utils/inferCaloriesFromMacros';
import { extractLabelsFromOFFProduct } from '@/utils/openFoodFactsMapper';
import { getProductName } from '@/utils/productName';

import { type FoodCreationOverrides, FoodService } from './FoodService';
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
  productFromSearch?: any;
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

type ExternalProductForSave = {
  source: ExternalFoodProductSource;
  product: any;
};

type USDAEditableProduct = {
  description?: string;
  brandOwner?: string;
  brandName?: string;
  gtinUpc?: string;
  ingredients?: string;
  [key: string]: unknown;
};

type MusclogEditableProduct = {
  name?: string;
  brand?: string;
  description?: string;
  [key: string]: unknown;
};

type OFFEditableProduct = {
  product_name?: string;
  brands?: string;
  code?: string;
  ingredients_text?: string;
  image_url?: string;
  [key: string]: unknown;
};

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

const NULLABLE_FOOD_TEXT_KEYS = [
  'brand',
  'barcode',
  'description',
  'imageUrl',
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
  if (!previousImage || !previousImage.startsWith('file://') || previousImage === nextImage) {
    return;
  }

  const { deleteFoodImage } = await import('@/utils/file');
  await deleteFoodImage(previousImage);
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

    const needsFoodLookup =
      Boolean(foodLog.foodId) &&
      typeof FoodService.getFoodById === 'function' &&
      ((foodEdits != null && 'imageUrl' in foodEdits) || foodEdits?.isFavorite === undefined);
    const currentFood = needsFoodLookup ? await FoodService.getFoodById(foodLog.foodId) : null;
    const previousImage =
      foodEdits != null && 'imageUrl' in foodEdits ? currentFood?.imageUrl : undefined;

    let effectiveFoodEdits: EditedFoodOverrides | null = foodEdits;
    if (
      foodEdits?.isFavorite === undefined &&
      currentFood &&
      selection.isFavorite !== Boolean(currentFood.isFavorite)
    ) {
      effectiveFoodEdits = { ...(foodEdits ?? {}), isFavorite: selection.isFavorite };
    }

    await NutritionService.updateNutritionLog(foodLog.id, {
      amount: selection.servingSize,
      date: dateTimestamp,
      mealType: selection.selectedMeal,
      portionId: selection.resolvedFoodServingMode ? (foodLog.portionId ?? null) : null,
      timezone,
      foodEdits: effectiveFoodEdits,
      ...(selection.volume ? { volume: selection.volume } : undefined),
    });

    if (effectiveFoodEdits != null && 'imageUrl' in effectiveFoodEdits) {
      await removeReplacedLocalFoodImage(previousImage, effectiveFoodEdits.imageUrl ?? undefined);
    }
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
      for (const key of NULLABLE_FOOD_TEXT_KEYS) {
        const raw = editedOverrides[key];
        if (raw === undefined) {
          continue;
        }

        const trimmed = raw?.trim() ?? '';
        const next = trimmed === '' ? undefined : trimmed;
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

  static async createFoodFromExternalProduct(
    input: CreateFoodFromExternalProductInput
  ): Promise<Food> {
    const externalProduct = this.resolveExternalProductForSave(input);
    if (!externalProduct) {
      throw new Error('Product details not loaded');
    }

    const { nutrition, isFavorite } = input;
    const effectiveIsFavorite = nutrition.editedOverrides?.isFavorite ?? isFavorite;
    const barcodeForSave =
      nutrition.editedOverrides?.barcode !== undefined
        ? nutrition.editedOverrides.barcode?.trim() || undefined
        : input.barcode || undefined;
    const productToSave = this.applyEditedOverridesToExternalProduct(
      externalProduct.source,
      externalProduct.product,
      nutrition.editedOverrides,
      barcodeForSave
    );
    const creationOverrides = this.pickFoodCreationOverrides(nutrition.editedOverrides);

    if (externalProduct.source === 'cnf') {
      return this.saveCnfProduct(productToSave as CnfProduct, input, creationOverrides);
    }

    if (externalProduct.source === 'ai') {
      return FoodService.createFromAiLabel(
        productToSave as AiLabelProduct,
        this.buildNutritionPayload(nutrition, effectiveIsFavorite),
        input.matchedPortion,
        ...(creationOverrides ? [creationOverrides] : [])
      );
    }

    if (!nutrition.editedOverrides) {
      const existing = await this.findExistingExternalFood(
        externalProduct.source,
        productToSave,
        barcodeForSave
      );
      if (existing) {
        if (effectiveIsFavorite && !existing.isFavorite) {
          await existing.toggleFavorite();
        }

        return existing;
      }
    }

    if (externalProduct.source === 'musclog') {
      return FoodService.createFromMusclogProduct(
        productToSave,
        this.buildNutritionPayload(nutrition, effectiveIsFavorite),
        barcodeForSave,
        ...(creationOverrides ? [creationOverrides] : [])
      );
    }

    if (externalProduct.source === 'usda') {
      const usdaNutrition = {
        ...this.buildNutritionPayload(nutrition, effectiveIsFavorite),
        micros: {
          ...this.extractUSDARawMicros(productToSave),
          ...nutrition.effectiveMicrosPer100g,
        },
      };

      return creationOverrides
        ? FoodService.createFromUSDAProduct(
            productToSave,
            usdaNutrition,
            input.matchedPortion,
            undefined,
            creationOverrides
          )
        : FoodService.createFromUSDAProduct(productToSave, usdaNutrition, input.matchedPortion);
    }

    const v3Nutrition = {
      ...this.buildNutritionPayload(nutrition, effectiveIsFavorite),
      micros: {
        ...this.extractOFFRawNutriments(productToSave),
        ...nutrition.effectiveMicrosPer100g,
      },
      nutriscore:
        this.normalizeGrade(productToSave.nutriscore_grade) ?? input.productFromSearch?.nutriscore,
      ecoscore:
        this.normalizeGrade(productToSave.ecoscore_grade) ?? input.productFromSearch?.ecoscore,
      novaGroup:
        typeof productToSave.nova_group === 'number'
          ? productToSave.nova_group
          : input.productFromSearch?.novaGroup,
      labels: extractLabelsFromOFFProduct(productToSave) ?? input.productFromSearch?.labels,
    };

    return creationOverrides
      ? FoodService.createFromV3Product(
          productToSave,
          v3Nutrition,
          input.matchedPortion,
          undefined,
          creationOverrides
        )
      : FoodService.createFromV3Product(productToSave, v3Nutrition, input.matchedPortion);
  }

  private static async findExistingExternalFood(
    source: ExternalFoodProductSource,
    product: any,
    barcode?: string
  ): Promise<Food | null> {
    switch (source) {
      case 'openfood': {
        const lookupBarcode = product?.code || barcode;
        if (lookupBarcode) {
          const byBarcode = await FoodService.getFoodByBarcode(String(lookupBarcode));
          if (byBarcode) {
            return byBarcode;
          }
        }

        if (typeof product?._id === 'string' && product._id.length > 0) {
          return FoodService.getFoodByExternalId(String(product._id));
        }

        return null;
      }

      case 'usda': {
        if (product?.fdcId != null) {
          const byExternalId = await FoodService.getFoodByExternalId(String(product.fdcId));
          if (byExternalId) {
            return byExternalId;
          }
        }

        const lookupBarcode = product?.gtinUpc || barcode;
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
    input: CreateFoodFromExternalProductInput,
    overrides?: FoodCreationOverrides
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
      ...(overrides ? [overrides] : [])
    );
  }

  private static resolveExternalProductForSave(
    context: ExternalProductContext
  ): ExternalProductForSave | null {
    const effectiveDetails = context.refetchedProductDetails ?? context.productDetails;

    if (isSuccessFoodDetailProductState(effectiveDetails)) {
      return {
        source: resolveExternalFoodSource(effectiveDetails, null),
        product: effectiveDetails.product,
      };
    }

    if (context.productFromSearch) {
      return {
        source: resolveExternalFoodSource(null, context.productFromSearch),
        product: context.productFromSearch,
      };
    }

    return null;
  }

  private static pickFoodCreationOverrides(
    editedOverrides: EditedFoodOverrides | null
  ): FoodCreationOverrides | undefined {
    if (!editedOverrides) {
      return undefined;
    }

    const out: FoodCreationOverrides = {};
    if (editedOverrides.brand !== undefined) {
      out.brand = editedOverrides.brand;
    }

    if (editedOverrides.barcode !== undefined) {
      out.barcode = editedOverrides.barcode;
    }

    if (editedOverrides.description !== undefined) {
      out.description = editedOverrides.description;
    }

    if (editedOverrides.imageUrl !== undefined) {
      out.imageUrl = editedOverrides.imageUrl;
    }

    if (editedOverrides.isFavorite !== undefined) {
      out.isFavorite = editedOverrides.isFavorite;
    }

    return Object.keys(out).length > 0 ? out : undefined;
  }

  private static resolveOptionalTextOverride(
    override: string | null | undefined,
    fallback: string | undefined
  ): string | undefined {
    if (override === undefined) {
      return fallback;
    }

    return override?.trim() || undefined;
  }

  private static applyEditedOverridesToExternalProduct(
    source: ExternalFoodProductSource,
    product: any,
    editedOverrides: EditedFoodOverrides | null,
    fallbackBarcode?: string
  ): any {
    if (!editedOverrides) {
      const usda = product as USDAEditableProduct;
      return source === 'usda' && fallbackBarcode && !usda.gtinUpc
        ? { ...product, gtinUpc: fallbackBarcode }
        : product;
    }

    switch (source) {
      case 'usda': {
        const usda = product as USDAEditableProduct;
        return {
          ...product,
          description: editedOverrides.name?.trim() || usda.description,
          brandOwner: this.resolveOptionalTextOverride(editedOverrides.brand, usda.brandOwner),
          brandName: editedOverrides.brand !== undefined ? undefined : usda.brandName,
          gtinUpc: this.resolveOptionalTextOverride(
            editedOverrides.barcode,
            usda.gtinUpc || fallbackBarcode
          ),
          ingredients: this.resolveOptionalTextOverride(
            editedOverrides.description,
            usda.ingredients
          ),
        };
      }

      case 'cnf': {
        const cnf = product as CnfProduct;
        return {
          ...cnf,
          name: editedOverrides.name?.trim() || cnf.name,
          groupName: this.resolveOptionalTextOverride(editedOverrides.brand, cnf.groupName) ?? '',
          comment: this.resolveOptionalTextOverride(editedOverrides.description, cnf.comment) ?? '',
        };
      }

      case 'musclog': {
        const musclog = product as MusclogEditableProduct;
        return {
          ...product,
          name: editedOverrides.name?.trim() || getProductName(product).name,
          brand: this.resolveOptionalTextOverride(editedOverrides.brand, musclog.brand),
          description: this.resolveOptionalTextOverride(
            editedOverrides.description,
            musclog.description
          ),
        };
      }

      case 'openfood':
      case 'ai': {
        const off = product as OFFEditableProduct;
        const fallbackName = getProductName(product).name;
        return {
          ...product,
          product_name: (editedOverrides.name?.trim() || fallbackName).trim() || fallbackName,
          brands: this.resolveOptionalTextOverride(editedOverrides.brand, off.brands),
          code:
            this.resolveOptionalTextOverride(
              editedOverrides.barcode,
              off.code || fallbackBarcode
            ) ?? '',
          ingredients_text: this.resolveOptionalTextOverride(
            editedOverrides.description,
            off.ingredients_text
          ),
          image_url: this.resolveOptionalTextOverride(editedOverrides.imageUrl, off.image_url),
        };
      }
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
