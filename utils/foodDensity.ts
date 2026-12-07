import foodDensityReferencesData from '@/data/foodDensityReferences.json';
import foundationFoodDensitiesData from '@/data/foundationFoodDensities.json';
import { isPlausibleGramsPerMl } from '@/utils/foodVolume';

export type DensityReferenceKey =
  | 'water'
  | 'milk'
  | 'cream'
  | 'juice'
  | 'vegetable_oil'
  | 'olive_oil'
  | 'butter'
  | 'honey'
  | 'maple_syrup'
  | 'sugar'
  | 'brown_sugar'
  | 'powdered_sugar'
  | 'flour'
  | 'cocoa_powder'
  | 'rice_uncooked'
  | 'rice_cooked'
  | 'oats'
  | 'lentils_dry'
  | 'beans_canned'
  | 'tomato_paste'
  | 'tomatoes_canned'
  | 'tomato_sauce'
  | 'yogurt'
  | 'peanut_butter'
  | 'mayonnaise'
  | 'cheese_grated'
  | 'cheese_shredded'
  | 'onion_chopped'
  | 'pepper_chopped'
  | 'leafy_greens'
  | 'salt'
  | 'ground_spices'
  | 'soy_sauce'
  | 'sour_cream'
  | 'vinegar';

export const DENSITY_REFERENCE_LABEL_KEYS = {
  water: 'food.density.references.water',
  milk: 'food.density.references.milk',
  cream: 'food.density.references.cream',
  juice: 'food.density.references.juice',
  vegetable_oil: 'food.density.references.vegetable_oil',
  olive_oil: 'food.density.references.olive_oil',
  butter: 'food.density.references.butter',
  honey: 'food.density.references.honey',
  maple_syrup: 'food.density.references.maple_syrup',
  sugar: 'food.density.references.sugar',
  brown_sugar: 'food.density.references.brown_sugar',
  powdered_sugar: 'food.density.references.powdered_sugar',
  flour: 'food.density.references.flour',
  cocoa_powder: 'food.density.references.cocoa_powder',
  rice_uncooked: 'food.density.references.rice_uncooked',
  rice_cooked: 'food.density.references.rice_cooked',
  oats: 'food.density.references.oats',
  lentils_dry: 'food.density.references.lentils_dry',
  beans_canned: 'food.density.references.beans_canned',
  tomato_paste: 'food.density.references.tomato_paste',
  tomatoes_canned: 'food.density.references.tomatoes_canned',
  tomato_sauce: 'food.density.references.tomato_sauce',
  yogurt: 'food.density.references.yogurt',
  peanut_butter: 'food.density.references.peanut_butter',
  mayonnaise: 'food.density.references.mayonnaise',
  cheese_grated: 'food.density.references.cheese_grated',
  cheese_shredded: 'food.density.references.cheese_shredded',
  onion_chopped: 'food.density.references.onion_chopped',
  pepper_chopped: 'food.density.references.pepper_chopped',
  leafy_greens: 'food.density.references.leafy_greens',
  salt: 'food.density.references.salt',
  ground_spices: 'food.density.references.ground_spices',
  soy_sauce: 'food.density.references.soy_sauce',
  sour_cream: 'food.density.references.sour_cream',
  vinegar: 'food.density.references.vinegar',
} as const satisfies Record<DensityReferenceKey, `food.density.references.${DensityReferenceKey}`>;

export type DensityReference = {
  key: DensityReferenceKey;
  gramsPerMl: number;
  labelKey: (typeof DENSITY_REFERENCE_LABEL_KEYS)[DensityReferenceKey];
};

const FOUNDATION_DENSITIES = foundationFoodDensitiesData as Record<
  string,
  { gramsPerMl: number; srLegacyFdcId: number }
>;

export const DENSITY_REFERENCES: readonly DensityReference[] = (
  foodDensityReferencesData.references as { key: string; gramsPerMl: number }[]
)
  .filter(
    (reference): reference is { key: DensityReferenceKey; gramsPerMl: number } =>
      reference.key in DENSITY_REFERENCE_LABEL_KEYS && isPlausibleGramsPerMl(reference.gramsPerMl)
  )
  .map((reference) => ({
    ...reference,
    labelKey: DENSITY_REFERENCE_LABEL_KEYS[reference.key],
  }));

export const FOUNDATION_FOOD_DENSITY_IDS: readonly string[] = Object.keys(FOUNDATION_DENSITIES);

export function foundationFoodDensity(externalId: string | null | undefined): number | undefined {
  if (!externalId) {
    return undefined;
  }

  const entry = FOUNDATION_DENSITIES[externalId];
  return entry && isPlausibleGramsPerMl(entry.gramsPerMl) ? entry.gramsPerMl : undefined;
}

export type FoodDensityUpdate = {
  foodId: string;
  gramsPerMl: number;
};

export function collapseDensities(
  entries: Iterable<{ foodId: string; gramsPerMl?: number }>
): FoodDensityUpdate[] {
  const byFoodId = new Map<string, number>();
  for (const { foodId, gramsPerMl } of entries) {
    if (gramsPerMl !== undefined) {
      byFoodId.set(foodId, gramsPerMl);
    }
  }

  return [...byFoodId].map(([foodId, gramsPerMl]) => ({ foodId, gramsPerMl }));
}
