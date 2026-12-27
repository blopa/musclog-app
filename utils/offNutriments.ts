import type { MicrosData } from '@/database/models/Food';
import type {
  ProductV3,
  SearchResultProduct,
  SuccessFoodProductState,
} from '@/types/openFoodFacts';
import { SALT_G_PER_SODIUM_G, statedNonNegativeNumber } from '@/utils/nutrientUnits';

export const NUTRIMENT_PROPERTIES = [
  'carbohydrates',
  'carbohydrates_100g',
  'carbohydrates_serving',
  'carbohydrates_unit',
  'carbohydrates_value',
  'energy',
  'energy-kcal',
  'energy-kcal_100g',
  'energy-kcal_serving',
  'energy-kcal_unit',
  'energy-kcal_value',
  'energy-kj',
  'energy-kj_100g',
  'energy-kj_serving',
  'energy-kj_unit',
  'energy-kj_value',
  'energy_100g',
  'energy_serving',
  'energy_unit',
  'energy_value',
  'fat',
  'fat_100g',
  'fat_serving',
  'fat_unit',
  'fat_value',
  'fiber',
  'fiber_100g',
  'fiber_serving',
  'fiber_unit',
  'fiber_value',
  'nova-group',
  'nova-group_100g',
  'nova-group_serving',
  'nova-group_unit',
  'nova-group_value',
  'proteins',
  'proteins_100g',
  'proteins_serving',
  'proteins_unit',
  'proteins_value',
  'salt',
  'salt_100g',
  'salt_serving',
  'salt_unit',
  'salt_value',
  'saturated-fat',
  'saturated-fat_100g',
  'saturated-fat_serving',
  'saturated-fat_unit',
  'saturated-fat_value',
  'sodium',
  'sodium_100g',
  'sodium_serving',
  'sodium_unit',
  'sodium_value',
  'sugars',
  'sugars_100g',
  'sugars_serving',
  'sugars_unit',
  'sugars_value',
  'alcohol',
  'alcohol_100g',
  'alcohol_serving',
  'alcohol_unit',
  'alcohol_value',
  'cerotic-acid',
  'cerotic-acid_100g',
  'cerotic-acid_serving',
  'cerotic-acid_unit',
  'cerotic-acid_value',
  'choline',
  'choline_100g',
  'choline_serving',
  'choline_unit',
  'choline_value',
  'starch',
  'starch_100g',
  'starch_serving',
  'starch_unit',
  'starch_value',
  'added-sugars',
  'added-sugars_100g',
  'added-sugars_unit',
  'added-sugars_value',
  'caffeine',
  'caffeine_100g',
  'caffeine_unit',
  'caffeine_value',
  'copper',
  'copper_100g',
  'copper_unit',
  'copper_value',
  'iron',
  'iron_100g',
  'iron_unit',
  'iron_value',
  'magnesium',
  'magnesium_100g',
  'magnesium_unit',
  'magnesium_value',
  'manganese',
  'manganese_100g',
  'manganese_unit',
  'manganese_value',
  'phosphorus',
  'phosphorus_100g',
  'phosphorus_unit',
  'phosphorus_value',
  'selenium',
  'selenium_100g',
  'selenium_unit',
  'selenium_value',
  'vitamin-a',
  'vitamin-a_100g',
  'vitamin-a_unit',
  'vitamin-a_value',
  'vitamin-c',
  'vitamin-c_100g',
  'vitamin-c_unit',
  'vitamin-c_value',
  'vitamin-d',
  'vitamin-d_100g',
  'vitamin-e',
  'vitamin-e_100g',
  'vitamin-e_unit',
  'vitamin-e_value',
  'vitamin-k',
  'vitamin-k_100g',
  'vitamin-k_unit',
  'vitamin-k_value',
  'vitamin-b1',
  'vitamin-b1_100g',
  'vitamin-b2',
  'vitamin-b2_100g',
  'vitamin-pp',
  'vitamin-pp_100g',
  'vitamin-b6',
  'vitamin-b6_100g',
  'vitamin-b9',
  'vitamin-b9_100g',
  'vitamin-b12',
  'vitamin-b12_100g',
  'pantothenic-acid',
  'pantothenic-acid_100g',
  'biotin',
  'biotin_100g',
  'zinc',
  'zinc_100g',
  'zinc_unit',
  'zinc_value',
  'calcium',
  'calcium_100g',
  'calcium_serving',
  'calcium_unit',
  'calcium_value',
  'cholesterol',
  'cholesterol_100g',
  'cholesterol_serving',
  'cholesterol_unit',
  'cholesterol_value',
  'iron_serving',
  'potassium',
  'potassium_100g',
  'potassium_serving',
  'potassium_unit',
  'potassium_value',
  'added-sugars_serving',
  'caffeine_serving',
  'copper_serving',
  'magnesium_serving',
  'manganese_serving',
  'phosphorus_serving',
  'selenium_serving',
  'vitamin-a_serving',
  'vitamin-c_serving',
  'vitamin-e_serving',
  'vitamin-k_serving',
  'zinc_serving',
  'trans-fat',
  'trans-fat_100g',
  'trans-fat_serving',
  'trans-fat_unit',
  'trans-fat_value',
  'polyunsaturated-fat',
  'polyunsaturated-fat_100g',
  'monounsaturated-fat',
  'monounsaturated-fat_100g',
  'nutrition-score-fr',
  'nutrition-score-fr_100g',
  'nutrition-score-fr_serving',
  'nutrition-score-uk',
  'nutrition-score-uk_100g',
  'nutrition-score-uk_serving',
  'iron_label',
  'calcium_label',
  'vitamin-a_label',
  'vitamin-c_label',
  'trans-fat_label',
  'fruits-vegetables-nuts-estimate-from-ingredients_100g',
  'fruits-vegetables-nuts-estimate-from-ingredients_serving',
  'fruits-vegetables-legumes-estimate-from-ingredients_100g',
  'fruits-vegetables-legumes-estimate-from-ingredients_serving',
  'carbon-footprint-from-known-ingredients_100g',
  'carbon-footprint-from-known-ingredients_product',
  'energy-kj_value_computed',
] as const;

export const OFF_MICRO_FIELDS = {
  'vitamin-a': 'vitaminA',
  'vitamin-c': 'vitaminC',
  'vitamin-d': 'vitaminD',
  'vitamin-e': 'vitaminE',
  'vitamin-k': 'vitaminK',
  'vitamin-b1': 'thiamin',
  'vitamin-b2': 'riboflavin',
  'vitamin-pp': 'niacin',
  'vitamin-b6': 'vitaminB6',
  'vitamin-b9': 'folate',
  'vitamin-b12': 'vitaminB12',
  'pantothenic-acid': 'pantothenicAcid',
  biotin: 'biotin',
  calcium: 'calcium',
  iron: 'iron',
  magnesium: 'magnesium',
  phosphorus: 'phosphorus',
  zinc: 'zinc',
  copper: 'copper',
  manganese: 'manganese',
  selenium: 'selenium',
  potassium: 'potassium',
  'trans-fat': 'transFat',
  'monounsaturated-fat': 'monounsaturatedFat',
  'polyunsaturated-fat': 'polyFat',
  cholesterol: 'cholesterol',
  alcohol: 'alcohol',
  caffeine: 'caffeine',
} as const satisfies Record<string, keyof MicrosData>;

export type NutrimentsWithEstimated = SuccessFoodProductState['product']['nutriments'] & {
  isEstimated: boolean;
};

export type OpenFoodFactsNutritionProduct =
  | SearchResultProduct
  | SuccessFoodProductState['product']
  | (ProductV3 & {
      nutriments_estimated?: ProductV3['nutriments'];
      nutrition?: SuccessFoodProductState['product']['nutrition'];
    });

function hasKeys(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && Object.keys(value).length > 0);
}

function v3NutrientValue(n: unknown): number | undefined {
  if (n == null) {
    return undefined;
  }

  const v =
    (n as { value?: number; value_per_100g?: number }).value ??
    (n as { value_per_100g?: number }).value_per_100g;

  return typeof v === 'number' && !Number.isNaN(v) ? v : undefined;
}

export function getNutrimentsFromV3Nutrition(
  product: OpenFoodFactsNutritionProduct
): Record<string, number | string> | null {
  const nutrition =
    product?.nutrition && typeof product.nutrition === 'object' ? product.nutrition : undefined;
  const rawSet = nutrition?.aggregated_set ?? nutrition?.input_sets?.[0];
  if (!rawSet) {
    return null;
  }

  const set =
    'nutrients' in rawSet && rawSet.nutrients && typeof rawSet.nutrients === 'object'
      ? (rawSet.nutrients as Record<string, unknown>)
      : (rawSet as Record<string, unknown>);

  const result: Record<string, number | string> = {};
  const coreNutriments = ['energy-kcal', 'proteins', 'carbohydrates', 'fat'];
  for (const prop of coreNutriments) {
    const value = v3NutrientValue(set[prop]);
    result[prop] = value ?? 0;
    if (value !== undefined) {
      result[`${prop}_100g`] = value;
    }
  }

  for (const prop of NUTRIMENT_PROPERTIES) {
    const isAmount = !prop.includes('_unit') && !prop.includes('_label');
    if (!isAmount || coreNutriments.includes(prop)) {
      continue;
    }

    const value = v3NutrientValue(set[prop]);
    if (value !== undefined) {
      result[prop] = value;
      if (!prop.includes('_')) {
        result[`${prop}_100g`] = value;
      }
    }
  }

  const alcoholEntry = set.alcohol;
  const entryUnit =
    alcoholEntry && typeof alcoholEntry === 'object'
      ? (alcoholEntry as { unit?: unknown }).unit
      : undefined;
  let alcoholUnit: string | undefined;
  if (typeof set.alcohol_unit === 'string') {
    alcoholUnit = set.alcohol_unit;
  } else if (typeof entryUnit === 'string') {
    alcoholUnit = entryUnit;
  }

  if (alcoholUnit !== undefined) {
    result.alcohol_unit = alcoholUnit;
  }

  const carbsTotal = v3NutrientValue(set['carbohydrates-total']);
  if (carbsTotal !== undefined) {
    result['carbohydrates-total'] = carbsTotal;
  }

  return result;
}

export function getNutrimentsWithFallback(
  product: OpenFoodFactsNutritionProduct
): NutrimentsWithEstimated | null {
  if (!hasKeys(product?.nutriments) && !hasKeys(product?.nutriments_estimated)) {
    const v3 = getNutrimentsFromV3Nutrition(product);
    if (v3) {
      return v3 as NutrimentsWithEstimated;
    }

    if (!product?.nutriments && !product?.nutriments_estimated) {
      return null;
    }
  }

  const estimated =
    product?.nutriments_estimated && typeof product.nutriments_estimated === 'object'
      ? product.nutriments_estimated
      : {};

  const nutriments =
    product?.nutriments && typeof product.nutriments === 'object' ? product.nutriments : {};

  return {
    ...nutriments,
    ...estimated,
    isEstimated: !!(product?.nutriments_estimated && !product?.nutriments),
  } as NutrimentsWithEstimated;
}

export function parseNumericNutriment(value: unknown): number | undefined {
  let num: number;
  if (typeof value === 'number') {
    num = value;
  } else if (typeof value === 'string') {
    num = Number.parseFloat(value.replace(',', '.'));
  } else {
    return undefined;
  }

  return Number.isFinite(num) ? num : undefined;
}

export function getNutrimentValue(
  nutriments: Record<string, unknown>,
  baseName: string
): number | undefined {
  const raw =
    nutriments[`${baseName}_100g`] ??
    nutriments[`${baseName}_serving`] ??
    nutriments[baseName] ??
    nutriments[`${baseName}_value`];

  return parseNumericNutriment(raw);
}

/**
 * Resolve OFF per-100g fiber: prefer the direct `fiber` nutriment, otherwise derive it from
 * `carbohydrates-total − carbohydrates` (OFF's `carbohydrates` is the net value when a separate
 * total is present). Always non-negative; falls back to 0 when neither path is available.
 */
export function resolveOpenFoodFactsFiberPer100g(nutriments: Record<string, unknown>): number {
  const directFiber = getNutrimentValue(nutriments, 'fiber');
  if (directFiber !== undefined) {
    return Math.max(0, directFiber);
  }

  const carbsTotal = getNutrimentValue(nutriments, 'carbohydrates-total');
  const carbs = getNutrimentValue(nutriments, 'carbohydrates');
  if (carbsTotal !== undefined && carbs !== undefined) {
    return Math.max(0, carbsTotal - carbs);
  }

  return 0;
}

/**
 * Resolve OFF per-100g sodium: prefer direct `sodium`, otherwise convert `salt` by dividing by 2.5
 * (table salt is ~40% sodium). Always finite and non-negative.
 */
export function resolveOpenFoodFactsSodiumPer100g(
  nutriments: Record<string, unknown>
): number | undefined {
  const sodium = statedNonNegativeNumber(getNutrimentValue(nutriments, 'sodium'));
  if (sodium !== undefined) {
    return sodium;
  }

  const salt = statedNonNegativeNumber(getNutrimentValue(nutriments, 'salt'));
  return salt !== undefined ? salt / SALT_G_PER_SODIUM_G : undefined;
}

/**
 * Resolve OFF per-100g alcohol in grams, rejecting `% vol` or unstated units.
 */
export function resolveOpenFoodFactsAlcoholPer100g(
  nutriments: Record<string, unknown>
): number | undefined {
  if (nutriments.alcohol_unit !== 'g') {
    return undefined;
  }

  return statedNonNegativeNumber(parseNumericNutriment(nutriments.alcohol_100g));
}

export function mapAllNutriments(nutriments: unknown): Record<string, unknown> {
  if (!nutriments || typeof nutriments !== 'object') {
    return {};
  }

  const rawNutriments = nutriments as Record<string, unknown>;
  const mappedNutriments: Record<string, unknown> = {};

  for (const prop of NUTRIMENT_PROPERTIES) {
    if (rawNutriments[prop] !== undefined) {
      mappedNutriments[prop] = rawNutriments[prop];
    }
  }

  return mappedNutriments;
}

function isOffProductLike(value: Record<string, unknown>): value is OpenFoodFactsNutritionProduct {
  return (
    value.nutriments !== undefined ||
    value.nutriments_estimated !== undefined ||
    value.nutrition !== undefined
  );
}

export function offMicrosPer100g(nutrimentsOrProduct: unknown): MicrosData {
  if (!nutrimentsOrProduct || typeof nutrimentsOrProduct !== 'object') {
    return {};
  }

  const candidate = nutrimentsOrProduct as Record<string, unknown>;
  const raw = isOffProductLike(candidate)
    ? (getNutrimentsWithFallback(candidate) as Record<string, unknown> | null)
    : candidate;
  if (!raw) {
    return {};
  }

  const micros: MicrosData = {};
  for (const [name, field] of Object.entries(OFF_MICRO_FIELDS)) {
    const value =
      name === 'alcohol'
        ? resolveOpenFoodFactsAlcoholPer100g(raw)
        : statedNonNegativeNumber(parseNumericNutriment(raw[`${name}_100g`]));
    if (value !== undefined) {
      micros[field] = value;
    }
  }

  return micros;
}
