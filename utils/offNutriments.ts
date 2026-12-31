import type { MicrosData } from '@/database/models/Food';
import type {
  ProductV3,
  SearchResultProduct,
  SuccessFoodProductState,
} from '@/types/openFoodFacts';
import { SALT_G_PER_SODIUM_G } from '@/utils/gramUnits';
import { statedNonNegativeNumber } from '@/utils/nutrientUnits';

const withSuffixes = (bases: readonly string[], suffixes: readonly string[]): string[] =>
  bases.flatMap((base) => suffixes.map((suffix) => `${base}${suffix}`));

const ALL_SUFFIXES = ['', '_100g', '_serving', '_unit', '_value'];
const PER_100G = ['', '_100g'];
const PER_100G_AND_SERVING = ['', '_100g', '_serving'];

export const NUTRIMENT_PROPERTIES: readonly string[] = [
  ...withSuffixes(
    [
      'carbohydrates',
      'energy',
      'energy-kcal',
      'energy-kj',
      'fat',
      'fiber',
      'nova-group',
      'proteins',
      'salt',
      'saturated-fat',
      'sodium',
      'sugars',
      'alcohol',
      'cerotic-acid',
      'choline',
      'starch',
      'cholesterol',
      'potassium',
      'calcium',
      'trans-fat',
      'added-sugars',
      'caffeine',
      'copper',
      'magnesium',
      'manganese',
      'phosphorus',
      'selenium',
      'vitamin-a',
      'vitamin-c',
      'vitamin-e',
      'vitamin-k',
      'zinc',
      'iron',
    ],
    ALL_SUFFIXES
  ),
  ...withSuffixes(
    [
      'polyunsaturated-fat',
      'monounsaturated-fat',
      'vitamin-b1',
      'vitamin-b2',
      'vitamin-pp',
      'vitamin-b6',
      'vitamin-b9',
      'vitamin-b12',
      'pantothenic-acid',
      'biotin',
      'vitamin-d',
    ],
    PER_100G
  ),
  ...withSuffixes(['nutrition-score-fr', 'nutrition-score-uk'], PER_100G_AND_SERVING),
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
];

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
  const rawSet =
    nutrition?.aggregated_set ??
    nutrition?.input_sets?.find((inputSet) => inputSet?.per !== 'serving');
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
  if (nutriments[`${baseName}_100g`] != null) {
    return parseNumericNutriment(nutriments[`${baseName}_100g`]);
  }

  if (nutriments[`${baseName}_serving`] != null) {
    return undefined;
  }

  return parseNumericNutriment(nutriments[baseName] ?? nutriments[`${baseName}_value`]);
}

// OFF's carbohydrates is the net value when a separate carbohydrates-total is present.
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

// OFF publishes salt, not sodium; table salt is about 40% sodium.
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
