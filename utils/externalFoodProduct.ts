import type { MicrosData } from '@/database/models';
import { isSuccessFoodDetailProductState } from '@/types/guards/openFoodFacts';
import type { ProductState } from '@/types/openFoodFacts';
import { totalCarbsForFoodSource } from '@/utils/carbsConvention';
import { isCnfProduct } from '@/utils/cnf/cnfProduct';
import type { CnfProduct } from '@/utils/cnf/cnfTypes';
import type { FoodDisplayQuality } from '@/utils/foodDisplayQuality';
import { toFiniteMacro } from '@/utils/inferCaloriesFromMacros';
import {
  getMusclogDisplayQuality,
  getMusclogNutritionPer100g,
  type MusclogProduct,
} from '@/utils/musclogProduct';
import {
  getNutrimentsWithFallback,
  getNutrimentValue,
  getOffDisplayQuality,
  type OpenFoodFactsNutritionProduct,
  parseOpenFoodFactsNutritionPer100g,
  resolveOpenFoodFactsFiberPer100g,
  resolveOpenFoodFactsSodiumPer100g,
} from '@/utils/openFoodFactsMapper';
import { mapUSDANutritient, type USDAFood } from '@/utils/usdaMapper';

export type ExternalFoodProductSource = 'openfood' | 'usda' | 'musclog' | 'cnf' | 'ai';
export type BarcodeFoodProductSource = Exclude<ExternalFoodProductSource, 'cnf' | 'ai'>;
export type BarcodeNutritionSource = ExternalFoodProductSource | null;
export type BarcodeSearchProduct = {
  source?: ExternalFoodProductSource | string;
  code?: string;
  gtinUpc?: string;
  fdcId?: string | number;
  servingSize?: number;
  servingSizeUnit?: string;
  serving_size?: string;
};

export type ProductDetailsQueryData =
  | ProductState
  | { status: 'success'; source: 'usda'; product: USDAFood }
  | { status: 'success'; source: 'musclog'; product: MusclogProduct }
  | { status: 'failure'; code?: string }
  | null;

export type SuccessExternalProductDetails = Extract<
  NonNullable<ProductDetailsQueryData>,
  { status: 'success' }
>;

export function isSuccessExternalProductDetails(
  details: ProductDetailsQueryData | null | undefined
): details is SuccessExternalProductDetails {
  if (!details) {
    return false;
  }

  if ('source' in details && (details.source === 'usda' || details.source === 'musclog')) {
    return details.status === 'success' && Boolean(details.product);
  }

  return isSuccessFoodDetailProductState(details);
}

export function inferBarcodeNutritionSource(
  details: ProductDetailsQueryData | null | undefined,
  productFromSearch: BarcodeSearchProduct | null | undefined
): BarcodeNutritionSource {
  const explicit =
    details && 'source' in details && typeof details.source === 'string'
      ? details.source
      : productFromSearch?.source;

  if (explicit === 'usda') {
    return 'usda';
  }

  if (explicit === 'musclog') {
    return 'musclog';
  }

  if (explicit === 'cnf') {
    return 'cnf';
  }

  if (explicit === 'ai') {
    return 'ai';
  }

  if (explicit === 'openfood') {
    return 'openfood';
  }

  if (details && isSuccessFoodDetailProductState(details)) {
    return 'openfood';
  }

  if (productFromSearch?.source === 'openfood') {
    return 'openfood';
  }

  return null;
}

export function resolveExternalFoodSource(
  details: ProductDetailsQueryData | null | undefined,
  productFromSearch: BarcodeSearchProduct | null | undefined
): ExternalFoodProductSource {
  const inferred = inferBarcodeNutritionSource(details, productFromSearch);
  if (inferred) {
    return inferred;
  }

  const product = details && 'product' in details ? details.product : productFromSearch;
  const productHints = product as BarcodeSearchProduct | null | undefined;
  if (productHints?.source === 'usda' || productHints?.fdcId) {
    return 'usda';
  }

  if (productHints?.source === 'musclog') {
    return 'musclog';
  }

  if (productHints?.source === 'cnf') {
    return 'cnf';
  }

  if (productHints?.source === 'ai') {
    return 'ai';
  }

  return 'openfood';
}

export function getExternalProductDisplayQuality(
  source: BarcodeNutritionSource,
  details: ProductDetailsQueryData | null | undefined
): FoodDisplayQuality | undefined {
  if (!details || !('product' in details) || !details.product) {
    return undefined;
  }

  if (source === 'musclog') {
    return getMusclogDisplayQuality(details.product as MusclogProduct);
  }

  if (source === 'openfood' && isSuccessFoodDetailProductState(details)) {
    return getOffDisplayQuality(details.product);
  }

  return undefined;
}

export function getProductBarcodeFromSearchProduct(productFromSearch: unknown): string {
  if (!productFromSearch || typeof productFromSearch !== 'object') {
    return '';
  }

  const product = productFromSearch as { code?: string; gtinUpc?: string };
  return product.code ?? product.gtinUpc ?? '';
}

function parsePositiveDecimal(raw: string): number | undefined {
  const value = Number.parseFloat(raw.replace(',', '.'));
  return Number.isFinite(value) && value > 0 ? value : undefined;
}

export type ExternalProductMeasure = {
  name: string;
  gramWeight: number;
};

type UsdaMeasureLike = {
  disseminationText?: string;
  gramWeight?: number;
};

type UsdaPortionLike = {
  gramWeight?: number;
  portionDescription?: string;
  modifier?: string;
};

type UsdaMeasuresProductLike = {
  source?: unknown;
  foodMeasures?: UsdaMeasureLike[];
  foodPortions?: UsdaPortionLike[];
  _raw?: {
    foodMeasures?: UsdaMeasureLike[];
    foodPortions?: UsdaPortionLike[];
  };
};

export function extractExternalProductMeasures(
  productDetails: ProductDetailsQueryData | null | undefined,
  productFromSearch?: unknown
): ExternalProductMeasure[] | undefined {
  if (isCnfProduct(productFromSearch)) {
    return productFromSearch.measures.length > 0 ? productFromSearch.measures : undefined;
  }

  const result: ExternalProductMeasure[] = [];
  const pushMeasure = (name: string | undefined, gramWeight: number | undefined) => {
    if (!name || !gramWeight || gramWeight <= 0) {
      return;
    }

    if (!result.some((entry) => entry.gramWeight === gramWeight)) {
      result.push({ name, gramWeight });
    }
  };

  const searchProduct =
    productFromSearch && typeof productFromSearch === 'object'
      ? (productFromSearch as UsdaMeasuresProductLike)
      : null;

  if (searchProduct?.source === 'usda') {
    const searchMeasures = searchProduct.foodMeasures ?? searchProduct._raw?.foodMeasures ?? [];
    for (const m of searchMeasures) {
      pushMeasure(m.disseminationText, m.gramWeight);
    }
  }

  const detailProduct =
    productDetails &&
    'source' in productDetails &&
    productDetails.source === 'usda' &&
    'product' in productDetails &&
    productDetails.product
      ? (productDetails.product as UsdaMeasuresProductLike)
      : null;

  if (detailProduct) {
    const detailMeasures = detailProduct.foodMeasures ?? detailProduct._raw?.foodMeasures ?? [];
    for (const m of detailMeasures) {
      pushMeasure(m.disseminationText, m.gramWeight);
    }

    const detailPortions = detailProduct.foodPortions ?? [];
    for (const p of detailPortions) {
      pushMeasure(p.portionDescription || p.modifier, p.gramWeight);
    }
  }

  return result.length > 0 ? result : undefined;
}

export function hasNoOffNutritionData(product: unknown): boolean {
  if (!product || typeof product !== 'object') {
    return false;
  }

  const candidate = product as {
    no_nutrition_data?: unknown;
    nutriments?: Record<string, unknown> | null;
  };

  return (
    candidate.no_nutrition_data === 'on' ||
    candidate.no_nutrition_data === '1' ||
    !candidate.nutriments ||
    Object.keys(candidate.nutriments).length === 0
  );
}

export function parseServingSizeFromProduct(
  product:
    | BarcodeSearchProduct
    | OpenFoodFactsNutritionProduct
    | SuccessExternalProductDetails['product']
    | USDAFood
    | MusclogProduct
    | null
    | undefined
): number | undefined {
  if (!product) {
    return undefined;
  }

  const candidate = product as BarcodeSearchProduct;
  const usdaServingSizeStr =
    candidate.servingSize != null
      ? `${candidate.servingSize}${candidate.servingSizeUnit || 'g'}`
      : null;

  const servingStr = candidate.serving_size ?? usdaServingSizeStr;

  if (!servingStr) {
    return undefined;
  }

  const str = String(servingStr);

  const parenMatch = str.match(/\(\s*(-?\d+(?:[.,]\d+)?)\s*(?:g|ml)\b/i);
  if (parenMatch) {
    const parsed = parsePositiveDecimal(parenMatch[1]);
    if (parsed !== undefined) {
      return parsed;
    }
  }

  const unitMatch = str.match(/(-?\d+(?:[.,]\d+)?)\s*(?:g|ml)\b/i);
  if (unitMatch) {
    return parsePositiveDecimal(unitMatch[1]);
  }

  const bareCountMatch = str.match(/(-?\d+(?:[.,]\d+)?)/);
  if (bareCountMatch) {
    return parsePositiveDecimal(bareCountMatch[1]) !== undefined ? 100 : undefined;
  }

  return undefined;
}

export type ProductNutritionPer100g = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  saturatedFat: number;
  sodium: number;
  alcohol: number;
  potassium: number;
  magnesium: number;
  zinc: number;
};

export const EMPTY_PRODUCT_NUTRITION: ProductNutritionPer100g = {
  calories: 0,
  protein: 0,
  carbs: 0,
  fat: 0,
  fiber: 0,
  sugar: 0,
  saturatedFat: 0,
  sodium: 0,
  alcohol: 0,
  potassium: 0,
  magnesium: 0,
  zinc: 0,
};

function parseMusclogNutritionPer100g(product: MusclogProduct): ProductNutritionPer100g {
  const n = getMusclogNutritionPer100g(product);
  return {
    ...EMPTY_PRODUCT_NUTRITION,
    calories: toFiniteMacro(n.calories),
    protein: toFiniteMacro(n.protein),
    carbs: toFiniteMacro(n.carbs),
    fat: toFiniteMacro(n.fat),
    fiber: toFiniteMacro(n.fiber),
    sugar: toFiniteMacro(n.sugar),
    saturatedFat: toFiniteMacro(n.saturatedFat),
    sodium: toFiniteMacro(n.sodium),
  };
}

function parseUSDANutritionPer100g(product: USDAFood): ProductNutritionPer100g {
  const nutrients = product.foodNutrients;
  // USDA FoodData Central foodNutrients are already reported per 100g/100ml across all data types
  // (including Branded foods, whose per-serving values live in labelNutrients).
  const normFactor = 1;

  const pick = (...numbers: string[]): number => {
    for (const num of numbers) {
      const value = mapUSDANutritient(nutrients, num);
      if (value != null) {
        return value;
      }
    }

    return 0;
  };

  const macro = (...numbers: string[]) => toFiniteMacro(pick(...numbers) * normFactor);
  // Minerals are reported in MG by USDA; convert to grams for storage.
  const mineralGrams = (...numbers: string[]) =>
    toFiniteMacro((pick(...numbers) / 1000) * normFactor);

  // USDA nutrient 1005 already includes fiber (= canonical total carbs).
  const carbs = macro('1005', '205');
  const fiber = macro('1079', '291');

  return {
    calories: macro('1008', '208', 'ENERC_KCAL'),
    protein: macro('1003', '203'),
    carbs: totalCarbsForFoodSource('usda', { carbs, fiber }),
    fat: macro('1004', '204'),
    fiber,
    sugar: macro('2000', '269', 'sugars'),
    saturatedFat: macro('1258', '606'),
    sodium: mineralGrams('1093', '307'),
    alcohol: macro('1018', '221'),
    potassium: mineralGrams('1092', '306'),
    magnesium: mineralGrams('1090', '304'),
    zinc: mineralGrams('1095', '309'),
  };
}

function parseCnfNutritionPer100g(product: CnfProduct): ProductNutritionPer100g {
  const n = product.nutrition;
  const fiber = toFiniteMacro(n.fiber);

  return {
    ...EMPTY_PRODUCT_NUTRITION,
    calories: toFiniteMacro(n.calories),
    protein: toFiniteMacro(n.protein),
    carbs: totalCarbsForFoodSource('cnf', { carbs: toFiniteMacro(n.carbs), fiber }),
    fat: toFiniteMacro(n.fat),
    fiber,
    sugar: toFiniteMacro(n.sugar),
    saturatedFat: toFiniteMacro(n.saturatedFat),
    sodium: toFiniteMacro(n.sodium),
    alcohol: toFiniteMacro(n.alcohol),
    potassium: toFiniteMacro(n.potassium),
    magnesium: toFiniteMacro(n.magnesium),
    zinc: toFiniteMacro(n.zinc),
  };
}

function parseOFFNutritionPer100g(product: OpenFoodFactsNutritionProduct): ProductNutritionPer100g {
  const { salt, ...nutrition } = parseOpenFoodFactsNutritionPer100g(product).nutrition;
  return nutrition;
}

export function parsePlainNutrimentsNutritionPer100g(
  product: OpenFoodFactsNutritionProduct
): ProductNutritionPer100g | null {
  const nutrients = getNutrimentsWithFallback(product);
  if (!nutrients) {
    return null;
  }

  const num = (key: string) => toFiniteMacro(getNutrimentValue(nutrients, key) ?? 0);
  const fiber = resolveOpenFoodFactsFiberPer100g(nutrients);

  return {
    ...EMPTY_PRODUCT_NUTRITION,
    calories: num('energy-kcal') || num('kcal'),
    protein: num('proteins'),
    carbs: num('carbohydrates'),
    fat: num('fat'),
    fiber,
    sugar: num('sugars'),
    saturatedFat: num('saturated-fat'),
    sodium: resolveOpenFoodFactsSodiumPer100g(nutrients),
    alcohol: num('alcohol'),
    potassium: num('potassium'),
    magnesium: num('magnesium'),
    zinc: num('zinc'),
  };
}

export function parseProductNutritionPer100g(
  source: ExternalFoodProductSource,
  product:
    | OpenFoodFactsNutritionProduct
    | SuccessExternalProductDetails['product']
    | USDAFood
    | MusclogProduct
    | CnfProduct
): ProductNutritionPer100g {
  switch (source) {
    case 'cnf':
      return parseCnfNutritionPer100g(product as CnfProduct);
    case 'musclog':
      return parseMusclogNutritionPer100g(product as MusclogProduct);
    case 'usda':
      return parseUSDANutritionPer100g(product as USDAFood);
    case 'openfood':
    case 'ai':
      return parseOFFNutritionPer100g(product as OpenFoodFactsNutritionProduct);
  }
}

export function microsFromNutrition(n: Partial<ProductNutritionPer100g>): MicrosData {
  const out: MicrosData = {};
  if (typeof n.sugar === 'number' && Number.isFinite(n.sugar)) {
    out.sugar = n.sugar;
  }

  if (typeof n.saturatedFat === 'number' && Number.isFinite(n.saturatedFat)) {
    out.saturatedFat = n.saturatedFat;
  }

  if (typeof n.sodium === 'number' && Number.isFinite(n.sodium)) {
    out.sodium = n.sodium;
  }

  if (typeof n.alcohol === 'number' && Number.isFinite(n.alcohol) && n.alcohol > 0) {
    out.alcohol = n.alcohol;
  }

  if (typeof n.potassium === 'number' && Number.isFinite(n.potassium) && n.potassium > 0) {
    out.potassium = n.potassium;
  }

  if (typeof n.magnesium === 'number' && Number.isFinite(n.magnesium) && n.magnesium > 0) {
    out.magnesium = n.magnesium;
  }

  if (typeof n.zinc === 'number' && Number.isFinite(n.zinc) && n.zinc > 0) {
    out.zinc = n.zinc;
  }

  return out;
}

/** The product macro mapper defaults missing values to zero. Drafts should leave unknown
 * micronutrients blank instead of claiming those nutrients are absent. */
export function reviewedMicrosFromNutrition(
  n: Partial<ProductNutritionPer100g>
): MicrosData | undefined {
  const values = Object.entries(microsFromNutrition(n)).filter(
    ([, value]) => typeof value === 'number' && value > 0
  );
  return values.length ? Object.fromEntries(values) : undefined;
}

export function parseCoreMacrosFromAlternateSource(state: ProductDetailsQueryData): {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
} | null {
  if (!isSuccessFoodDetailProductState(state)) {
    return null;
  }

  const source = resolveExternalFoodSource(state, null);
  const { calories, protein, carbs, fat, fiber } = parseProductNutritionPer100g(
    source,
    state.product
  );

  return { calories, protein, carbs, fat, fiber };
}

export function areCoreMacrosEffectivelyZero(data: {
  calories?: unknown;
  protein?: unknown;
  carbs?: unknown;
  fat?: unknown;
  fiber?: unknown;
}): boolean {
  const eps = 1e-6;
  return (
    Math.abs(toFiniteMacro(data.calories)) < eps &&
    Math.abs(toFiniteMacro(data.protein)) < eps &&
    Math.abs(toFiniteMacro(data.carbs)) < eps &&
    Math.abs(toFiniteMacro(data.fat)) < eps &&
    Math.abs(toFiniteMacro(data.fiber)) < eps
  );
}
