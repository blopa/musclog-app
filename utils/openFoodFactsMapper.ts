import { type EnergyUnit, Units } from '@/constants/settings';
import { type FoodLabels } from '@/database/models/Food';
import { UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import i18n from '@/lang/lang';
import { ProductV3, SearchResultProduct, SuccessFoodProductState } from '@/types/openFoodFacts';
import type { MicrosData } from '@/utils/microsData';

import { totalCarbsForFoodSource } from './carbsConvention';
import { formatEnergyWithUnitLabel } from './energyLabel';
import { per100gDisplayAmount } from './foodDescriptionAmount';
import type { FoodDisplayQuality } from './foodDisplayQuality';
import { resolveRoundedPer100gCaloriesForDisplay, toFiniteMacro } from './inferCaloriesFromMacros';
import { repairMilligramsAsGrams } from './mgAsGrams';
import { dropImpossibleMicros } from './microCeilings';
import { definedMicros, statedNonNegativeNumber } from './nutrientUnits';
import {
  getNutrimentsWithFallback,
  getNutrimentValue,
  mapAllNutriments,
  offMicrosPer100g,
  type OpenFoodFactsNutritionProduct,
  resolveOpenFoodFactsFiberPer100g,
  resolveOpenFoodFactsSodiumPer100g,
} from './offNutriments';
import { getProductName as _getProductName } from './productName';
import { getMassUnitI18nKey } from './units';

export type OpenFoodFactsNutritionPer100g = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  salt?: number;
  micros?: MicrosData;
};

export type ParsedOpenFoodFactsNutrition = {
  nutrition: OpenFoodFactsNutritionPer100g;
  availability: {
    calories: boolean;
    protein: boolean;
    carbs: boolean;
    fat: boolean;
  };
  allNutriments: Record<string, unknown>;
  roundedCaloriesForDisplay: number;
};

const EMPTY_OPEN_FOOD_FACTS_NUTRITION: OpenFoodFactsNutritionPer100g = {
  calories: 0,
  protein: 0,
  carbs: 0,
  fat: 0,
  fiber: 0,
};

// OFF's carbohydrate convention is mixed by region; every save and display path goes through this.
export function parseOpenFoodFactsNutritionPer100g(
  product: OpenFoodFactsNutritionProduct
): ParsedOpenFoodFactsNutrition {
  const nutriments = getNutrimentsWithFallback(product);
  if (!nutriments) {
    return {
      nutrition: { ...EMPTY_OPEN_FOOD_FACTS_NUTRITION },
      availability: {
        calories: false,
        protein: false,
        carbs: false,
        fat: false,
      },
      allNutriments: {},
      roundedCaloriesForDisplay: 0,
    };
  }

  const allNutriments = mapAllNutriments(nutriments);
  const offMicros = offMicrosPer100g(nutriments);
  const numberFor = (key: string): number => toFiniteMacro(getNutrimentValue(nutriments, key) ?? 0);
  const statedNonNeg = (key: string): number | undefined =>
    statedNonNegativeNumber(getNutrimentValue(nutriments, key));

  const rawCalories = getNutrimentValue(nutriments, 'energy-kcal');
  const rawProtein = getNutrimentValue(nutriments, 'proteins');
  const rawCarbs = getNutrimentValue(nutriments, 'carbohydrates');
  const rawFat = getNutrimentValue(nutriments, 'fat');

  const protein = rawProtein !== undefined ? Math.max(0, rawProtein) : 0;
  const availableCarbs = rawCarbs !== undefined ? Math.max(0, rawCarbs) : undefined;
  const fat = rawFat !== undefined ? Math.max(0, rawFat) : 0;

  const carbsTotalRaw = getNutrimentValue(nutriments, 'carbohydrates-total');
  const fiber = resolveOpenFoodFactsFiberPer100g(nutriments);

  const sugar = statedNonNeg('sugars');
  const saturatedFat = statedNonNeg('saturated-fat');
  const sodium = resolveOpenFoodFactsSodiumPer100g(nutriments);
  const salt = statedNonNeg('salt');

  const carbs =
    availableCarbs !== undefined
      ? totalCarbsForFoodSource('openfood', {
          carbs: availableCarbs,
          fiber,
          offCarbsTotal: carbsTotalRaw,
          energyReconciliation: {
            statedKcalPer100g: numberFor('energy-kcal'),
            protein,
            fat,
            alcohol: offMicros.alcohol,
          },
        })
      : 0;

  const roundedCaloriesForDisplay = resolveRoundedPer100gCaloriesForDisplay({
    calories: rawCalories,
    protein: rawProtein !== undefined ? protein : undefined,
    carbs: availableCarbs !== undefined ? carbs : undefined,
    fat: rawFat !== undefined ? fat : undefined,
    fiber,
  });

  const stated = definedMicros({ ...offMicros, sugar, saturatedFat, sodium });
  const micros =
    stated && definedMicros(dropImpossibleMicros(repairMilligramsAsGrams(stated) ?? stated));

  return {
    nutrition: {
      calories: numberFor('energy-kcal'),
      protein,
      carbs,
      fat,
      fiber,
      salt,
      ...(micros ? { micros } : {}),
    },
    availability: {
      calories: rawCalories !== undefined,
      protein: rawProtein !== undefined,
      carbs: availableCarbs !== undefined,
      fat: rawFat !== undefined,
    },
    allNutriments,
    roundedCaloriesForDisplay,
  };
}

export function extractLabelsFromOFFProduct(product: {
  labels_tags?: string[];
  ingredients_analysis_tags?: string[];
}): FoodLabels | undefined {
  const lt = product.labels_tags ?? [];
  const at = product.ingredients_analysis_tags ?? [];

  if (lt.length === 0 && at.length === 0) {
    return undefined;
  }

  const organic = lt.some((t) => t === 'en:organic' || t === 'en:eu-organic') ? true : undefined;
  const fairTrade = lt.some((t) => t === 'en:fair-trade' || t === 'en:fairtrade')
    ? true
    : undefined;

  let vegan: boolean | undefined;
  if (at.includes('en:vegan')) {
    vegan = true;
  } else if (at.includes('en:non-vegan')) {
    vegan = false;
  }

  let vegetarian: boolean | undefined;
  if (at.includes('en:vegetarian')) {
    vegetarian = true;
  } else if (at.includes('en:non-vegetarian')) {
    vegetarian = false;
  }

  let palmOilFree: boolean | undefined;
  if (at.includes('en:palm-oil-free')) {
    palmOilFree = true;
  } else if (at.includes('en:palm-oil')) {
    palmOilFree = false;
  }

  const result: FoodLabels = {};
  if (organic !== undefined) {
    result.organic = organic;
  }

  if (fairTrade !== undefined) {
    result.fairTrade = fairTrade;
  }

  if (vegan !== undefined) {
    result.vegan = vegan;
  }

  if (vegetarian !== undefined) {
    result.vegetarian = vegetarian;
  }

  if (palmOilFree !== undefined) {
    result.palmOilFree = palmOilFree;
  }

  return Object.keys(result).length > 0 ? result : undefined;
}

export type OpenFoodFactsQualityProduct = {
  nutriscore_grade?: unknown;
  ecoscore_grade?: unknown;
  nova_group?: unknown;
  labels_tags?: string[];
  ingredients_analysis_tags?: string[];
};

export function getOffDisplayQuality(
  product: OpenFoodFactsQualityProduct | null | undefined
): FoodDisplayQuality | undefined {
  if (!product) {
    return undefined;
  }

  const nutriScore =
    typeof product.nutriscore_grade === 'string' && product.nutriscore_grade
      ? product.nutriscore_grade.toLowerCase()
      : undefined;
  const ecoScore =
    typeof product.ecoscore_grade === 'string' && product.ecoscore_grade
      ? product.ecoscore_grade.toLowerCase()
      : undefined;
  const novaGroup = typeof product.nova_group === 'number' ? product.nova_group : undefined;
  const labels = extractLabelsFromOFFProduct(product);

  if (nutriScore == null && ecoScore == null && novaGroup == null && labels == null) {
    return undefined;
  }

  return { nutriScore, ecoScore, novaGroup, labels };
}

export function mapOpenFoodFactsProduct(
  product: SearchResultProduct,
  units: Units = 'metric',
  energyUnit: EnergyUnit = 'kcal'
): UnifiedFoodResult {
  const parsedNutrition = parseOpenFoodFactsNutritionPer100g(product);
  const { availability, nutrition, allNutriments } = parsedNutrition;
  const micros = nutrition.micros;
  const scoreValue = (key: string): number | undefined => getNutrimentValue(allNutriments, key);

  const calories =
    parsedNutrition.roundedCaloriesForDisplay > 0
      ? parsedNutrition.roundedCaloriesForDisplay
      : undefined;
  const protein = availability.protein ? nutrition.protein : undefined;
  const carbs = availability.carbs ? nutrition.carbs : undefined;
  const fat = availability.fat ? nutrition.fat : undefined;
  const fiber = nutrition.fiber;

  const nutritionScoreFr = scoreValue('nutrition-score-fr');
  const nutritionScoreUk = scoreValue('nutrition-score-uk');

  const fruitsVegetablesNutsEstimate = scoreValue(
    'fruits-vegetables-nuts-estimate-from-ingredients'
  );
  const fruitsVegetablesLegumesEstimate = scoreValue(
    'fruits-vegetables-legumes-estimate-from-ingredients'
  );

  const carbonFootprint = scoreValue('carbon-footprint-from-known-ingredients');

  const {
    nutriScore: nutriscoreGrade,
    ecoScore: ecoscoreGrade,
    novaGroup,
    labels,
  } = getOffDisplayQuality(product) ?? {};

  return {
    id: product.code || String(Math.random()),
    name: getProductName(product),
    description: calories
      ? i18n.t('food.descriptionFormat', {
          brand: product.brands || product.generic_name || i18n.t('food.generic'),
          calories: formatEnergyWithUnitLabel(calories, energyUnit),
          amount: per100gDisplayAmount(units),
          unit: i18n.t(getMassUnitI18nKey(units)),
        })
      : i18n.t('common.joinBullet', {
          first: product.brands || product.generic_name || i18n.t('food.generic'),
          second: i18n.t('food.notAvailable'),
        }),
    brand: product.brands,
    imageUrl: product.image_url,
    serving_size: product.serving_size,
    calories,
    protein,
    carbs,
    fat,
    fiber,
    nutriments: {
      ...allNutriments,
      macronutrients: {
        protein,
        carbs,
        fat,
        fiber,
        sugars: micros?.sugar,
        saturatedFat: micros?.saturatedFat,
        transFat: micros?.transFat,
        polyunsaturatedFat: micros?.polyFat,
        monounsaturatedFat: micros?.monounsaturatedFat,
        alcohol: micros?.alcohol,
      },
      vitamins: {
        vitaminA: micros?.vitaminA,
        vitaminC: micros?.vitaminC,
        vitaminE: micros?.vitaminE,
        vitaminK: micros?.vitaminK,
      },
      minerals: {
        calcium: micros?.calcium,
        iron: micros?.iron,
        magnesium: micros?.magnesium,
        potassium: micros?.potassium,
        zinc: micros?.zinc,
        sodium: micros?.sodium,
      },
      scores: {
        nutritionScoreFr,
        nutritionScoreUk,
      },
      estimates: {
        fruitsVegetablesNutsEstimate,
        fruitsVegetablesLegumesEstimate,
      },
      environmental: {
        carbonFootprint,
      },
      other: {
        cholesterol: micros?.cholesterol,
        caffeine: micros?.caffeine,
        salt: nutrition.salt,
      },
    },
    category: product.generic_name?.trim() || undefined,
    source: 'openfood' as const,
    nutriscore: nutriscoreGrade,
    ecoscore: ecoscoreGrade,
    novaGroup,
    labels,
    _raw: product,
  };
}

export type GetProductNameInput =
  | SearchResultProduct
  | ProductV3
  | SuccessFoodProductState
  | { product?: SearchResultProduct | ProductV3 }
  | { products?: (SearchResultProduct | ProductV3)[] };

export function getProductName(data: GetProductNameInput | null | undefined): string {
  return _getProductName(data).name;
}
