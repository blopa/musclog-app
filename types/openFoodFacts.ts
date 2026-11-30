import type {
  Product as ProductV2,
  Product as ProductV3,
  ProductStateV3,
  SearchResult as V2SearchResult,
} from '@openfoodfacts/openfoodfacts-nodejs';

export type { ProductStateV3 as ProductState, ProductV2, ProductV3, V2SearchResult };

export type SearchResultProduct = ProductV2;

/**
 * OFF product name fields used by getProductName (aligned with OFF Data fields / API).
 * @see https://wiki.openfoodfacts.org/Data_fields
 * @see https://openfoodfacts.github.io/openfoodfacts-server/api/ref-v2/
 * Localized: product_name_LANG, generic_name_LANG (e.g. product_name_en, generic_name_fr).
 */
export interface ProductNameFields {
  product_name?: string;
  abbreviated_product_name?: string;
  generic_name?: string;
  brands?: string;
  categories?: string;
  lang?: string;
  [key: `product_name_${string}`]: string | undefined;
  [key: `generic_name_${string}`]: string | undefined;
}

export interface MappedNutriments {
  macronutrients?: {
    protein?: number;
    carbs?: number;
    fat?: number;
    fiber?: number;
    sugars?: number;
    saturatedFat?: number;
    transFat?: number;
    polyunsaturatedFat?: number;
    monounsaturatedFat?: number;
    alcohol?: number;
  };
  vitamins?: {
    vitaminA?: number;
    vitaminC?: number;
    vitaminE?: number;
    vitaminK?: number;
  };
  minerals?: {
    calcium?: number;
    iron?: number;
    magnesium?: number;
    potassium?: number;
    zinc?: number;
    sodium?: number;
  };
  scores?: {
    nutritionScoreFr?: number;
    nutritionScoreUk?: number;
  };
  estimates?: {
    fruitsVegetablesNutsEstimate?: number;
    fruitsVegetablesLegumesEstimate?: number;
  };
  environmental?: {
    carbonFootprint?: number;
  };
  other?: {
    cholesterol?: number;
    caffeine?: number;
    salt?: number;
  };
  [key: string]: unknown;
}

export interface V3Nutrient {
  value?: number;
  value_per_100g?: number;
  value_per_serving?: number;
  unit?: string;
  name?: string;
  id?: string;
}

export interface V3NutritionSet {
  [nutrientId: string]: V3Nutrient | number | string | undefined;
}

export interface V3Nutrition {
  aggregated_set?: V3NutritionSet;
  input_sets?: V3NutritionSet[];
  data_per_100g?: V3NutritionSet;
  data_per_serving?: V3NutritionSet;
}

export interface SuccessFoodProductState {
  status: 'success';
  product: ProductV3 & {
    product_type: 'food';
    // for fiber, do carbohydrates-total - carbohydrates
    nutriments?: ProductV3['nutriments'];
    nutriments_estimated?: ProductV3['nutriments'];
    nutrition?: V3Nutrition;
  };
}
