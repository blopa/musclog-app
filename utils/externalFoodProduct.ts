import type { MicrosData } from '@/database/models';
import { isSuccessFoodDetailProductState } from '@/types/guards/openFoodFacts';
import type { ProductState } from '@/types/openFoodFacts';
import { totalCarbsForFoodSource } from '@/utils/carbsConvention';
import { cnfMicrosFromNutrition } from '@/utils/cnf/cnfNutrients';
import { isCnfProduct } from '@/utils/cnf/cnfProduct';
import type { CnfProduct } from '@/utils/cnf/cnfTypes';
import type { FoodDisplayQuality } from '@/utils/foodDisplayQuality';
import { toFiniteMacro } from '@/utils/inferCaloriesFromMacros';
import {
  getMusclogDisplayQuality,
  getMusclogNutritionPer100g,
  type MusclogProduct,
} from '@/utils/musclogProduct';
import { definedMicros, statedNonNegativeNumber } from '@/utils/nutrientUnits';
import {
  getNutrimentsWithFallback,
  getNutrimentValue,
  getOffDisplayQuality,
  offMicrosPer100g,
  type OpenFoodFactsNutritionProduct,
  parseOpenFoodFactsNutritionPer100g,
  resolveOpenFoodFactsFiberPer100g,
  resolveOpenFoodFactsSodiumPer100g,
} from '@/utils/openFoodFactsMapper';
import { mapUSDANutritient, type USDAFood, usdaMicrosPer100g } from '@/utils/usdaMapper';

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
  sugar?: number;
  saturatedFat?: number;
  sodium?: number;
  alcohol?: number;
  potassium?: number;
  magnesium?: number;
  zinc?: number;
  micros?: MicrosData;
};

export const EMPTY_PRODUCT_NUTRITION: ProductNutritionPer100g = {
  calories: 0,
  protein: 0,
  carbs: 0,
  fat: 0,
  fiber: 0,
};

const MICRONUTRIENT_KEYS = [
  'sugar',
  'saturatedFat',
  'sodium',
  'alcohol',
  'potassium',
  'magnesium',
  'zinc',
] as const satisfies readonly (keyof ProductNutritionPer100g & keyof MicrosData)[];

function statedAmount(value: number | null | undefined): number | undefined {
  return statedNonNegativeNumber(value);
}

function parseMusclogNutritionPer100g(product: MusclogProduct): ProductNutritionPer100g {
  const n = getMusclogNutritionPer100g(product);
  const sugar = statedAmount(n.sugar);
  const saturatedFat = statedAmount(n.saturatedFat);
  const sodium = statedAmount(n.sodium);
  const micros = definedMicros({
    ...(sugar !== undefined ? { sugar } : {}),
    ...(saturatedFat !== undefined ? { saturatedFat } : {}),
    ...(sodium !== undefined ? { sodium } : {}),
  });

  return {
    ...EMPTY_PRODUCT_NUTRITION,
    calories: toFiniteMacro(n.calories),
    protein: toFiniteMacro(n.protein),
    carbs: toFiniteMacro(n.carbs),
    fat: toFiniteMacro(n.fat),
    fiber: toFiniteMacro(n.fiber),
    sugar,
    saturatedFat,
    sodium,
    ...(micros ? { micros } : {}),
  };
}

function parseUSDANutritionPer100g(product: USDAFood): ProductNutritionPer100g {
  const nutrients = product.foodNutrients;

  const pick = (...numbers: string[]): number | undefined => {
    for (const num of numbers) {
      const value = mapUSDANutritient(nutrients, num);
      if (value != null) {
        return value;
      }
    }

    return undefined;
  };

  const macro = (...numbers: string[]) => toFiniteMacro(pick(...numbers) ?? 0);

  // USDA nutrient 1005 already includes fiber (= canonical total carbs).
  const carbs = macro('1005', '205');
  const fiber = macro('1079', '291');
  const micros = definedMicros(usdaMicrosPer100g(nutrients));

  return {
    calories: macro('1008', '208', 'ENERC_KCAL'),
    protein: macro('1003', '203'),
    carbs: totalCarbsForFoodSource('usda', { carbs, fiber }),
    fat: macro('1004', '204'),
    fiber,
    sugar: micros?.sugar,
    saturatedFat: micros?.saturatedFat,
    sodium: micros?.sodium,
    alcohol: micros?.alcohol,
    potassium: micros?.potassium,
    magnesium: micros?.magnesium,
    zinc: micros?.zinc,
    ...(micros ? { micros } : {}),
  };
}

function parseCnfNutritionPer100g(product: CnfProduct): ProductNutritionPer100g {
  const n = product.nutrition;
  const fiber = toFiniteMacro(n.fiber);
  const micros = definedMicros(cnfMicrosFromNutrition(n));

  return {
    ...EMPTY_PRODUCT_NUTRITION,
    calories: toFiniteMacro(n.calories),
    protein: toFiniteMacro(n.protein),
    carbs: totalCarbsForFoodSource('cnf', { carbs: toFiniteMacro(n.carbs), fiber }),
    fat: toFiniteMacro(n.fat),
    fiber,
    sugar: statedAmount(n.sugar),
    saturatedFat: statedAmount(n.saturatedFat),
    sodium: statedAmount(n.sodium),
    alcohol: statedAmount(n.alcohol),
    potassium: statedAmount(n.potassium),
    magnesium: statedAmount(n.magnesium),
    zinc: statedAmount(n.zinc),
    ...(micros ? { micros } : {}),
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
  const stated = (key: string) => statedAmount(getNutrimentValue(nutrients, key));
  const fiber = resolveOpenFoodFactsFiberPer100g(nutrients);
  const sugar = stated('sugars');
  const saturatedFat = stated('saturated-fat');
  const sodium = resolveOpenFoodFactsSodiumPer100g(nutrients);
  const alcohol = stated('alcohol');
  const potassium = stated('potassium');
  const magnesium = stated('magnesium');
  const zinc = stated('zinc');
  const micros = definedMicros({
    ...offMicrosPer100g(nutrients),
    ...(sugar !== undefined ? { sugar } : {}),
    ...(saturatedFat !== undefined ? { saturatedFat } : {}),
    ...(sodium !== undefined ? { sodium } : {}),
    ...(alcohol !== undefined ? { alcohol } : {}),
    ...(potassium !== undefined ? { potassium } : {}),
    ...(magnesium !== undefined ? { magnesium } : {}),
    ...(zinc !== undefined ? { zinc } : {}),
  });

  return {
    ...EMPTY_PRODUCT_NUTRITION,
    calories: num('energy-kcal') || num('kcal'),
    protein: num('proteins'),
    carbs: num('carbohydrates'),
    fat: num('fat'),
    fiber,
    sugar,
    saturatedFat,
    sodium,
    alcohol,
    potassium,
    magnesium,
    zinc,
    ...(micros ? { micros } : {}),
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
  if (n.micros) {
    for (const [key, value] of Object.entries(n.micros)) {
      const valid = statedNonNegativeNumber(value);
      if (valid !== undefined) {
        out[key] = valid;
      }
    }
  }

  for (const key of MICRONUTRIENT_KEYS) {
    const valid = statedNonNegativeNumber(n[key]);
    if (valid !== undefined) {
      out[key] = valid;
    }
  }

  return out;
}

export function reviewedMicrosFromNutrition(
  n: Partial<ProductNutritionPer100g>
): MicrosData | undefined {
  const micros = microsFromNutrition(n);
  return Object.keys(micros).length > 0 ? micros : undefined;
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
