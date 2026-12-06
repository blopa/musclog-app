import foodDensityReferencesData from '@/data/foodDensityReferences.json';
import foundationFoodDensitiesData from '@/data/foundationFoodDensities.json';
import commonFoundationFoods from '@/data/common_foundation_foods.json';
import usdaFoundationFoods from '@/data/usda_foundation_foods.json';
import {
  DENSITY_REFERENCE_LABEL_KEYS,
  DENSITY_REFERENCES,
  foundationFoodDensity,
  FOUNDATION_FOOD_DENSITY_IDS,
} from '@/utils/foodDensity';
import { MAX_GRAMS_PER_ML, MIN_GRAMS_PER_ML } from '@/utils/foodVolume';

describe('density references', () => {
  it('has a label key for every reference in the data file and no others', () => {
    const dataKeys = foodDensityReferencesData.references.map((reference) => reference.key).sort();

    expect(Object.keys(DENSITY_REFERENCE_LABEL_KEYS).sort()).toEqual(dataKeys);
    expect(DENSITY_REFERENCES.map((reference) => reference.key).sort()).toEqual(dataKeys);
  });

  it('points every label at the food.density.references namespace', () => {
    for (const [key, labelKey] of Object.entries(DENSITY_REFERENCE_LABEL_KEYS)) {
      expect(labelKey).toBe(`food.density.references.${key}`);
    }
  });

  it('keeps every reference density inside the bounds the app accepts', () => {
    for (const reference of DENSITY_REFERENCES) {
      expect(reference.gramsPerMl).toBeGreaterThanOrEqual(MIN_GRAMS_PER_ML);
      expect(reference.gramsPerMl).toBeLessThanOrEqual(MAX_GRAMS_PER_ML);
    }
  });

  it('lists a reference at most once', () => {
    const keys = DENSITY_REFERENCES.map((reference) => reference.key);

    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('foundation food densities', () => {
  const seedIds = new Set(
    [...usdaFoundationFoods, ...commonFoundationFoods].map(
      (row) => (row as { external_id: string }).external_id
    )
  );

  it('only names foods the seed files contain', () => {
    for (const externalId of Object.keys(foundationFoodDensitiesData)) {
      expect(seedIds.has(externalId)).toBe(true);
    }
  });

  it('answers a bundled density and nothing for an unknown food', () => {
    const [externalId] = FOUNDATION_FOOD_DENSITY_IDS;

    expect(foundationFoodDensity(externalId)).toBeGreaterThan(0);
    expect(foundationFoodDensity('not-a-food')).toBeUndefined();
    expect(foundationFoodDensity(null)).toBeUndefined();
    expect(foundationFoodDensity(undefined)).toBeUndefined();
  });

  it('keeps every bundled density plausible', () => {
    for (const externalId of FOUNDATION_FOOD_DENSITY_IDS) {
      const density = foundationFoodDensity(externalId);

      expect(density).toBeDefined();
      expect(density as number).toBeGreaterThanOrEqual(MIN_GRAMS_PER_ML);
      expect(density as number).toBeLessThanOrEqual(MAX_GRAMS_PER_ML);
    }
  });
});
