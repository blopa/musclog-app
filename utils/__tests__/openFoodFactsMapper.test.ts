import i18n from '@/lang/lang';
import { getNutrimentsFromV3Nutrition } from '@/utils/offNutriments';
import {
  getNutrimentsWithFallback,
  getNutrimentValue,
  resolveOpenFoodFactsFiberPer100g,
} from '@/utils/offNutriments';
import {
  extractLabelsFromOFFProduct,
  getOffDisplayQuality,
  getProductName,
  mapOpenFoodFactsProduct,
  parseOpenFoodFactsNutritionPer100g,
} from '@/utils/openFoodFactsMapper';

const carbsCase = (extra: Record<string, unknown>) => ({
  nutriments: {
    proteins_100g: 5,
    carbohydrates_100g: 30,
    fat_100g: 3,
    fiber_100g: 6,
    ...extra,
  },
});

describe('getNutrimentsFromV3Nutrition input sets', () => {
  it('uses the first input set that is not per serving', () => {
    const result = getNutrimentsFromV3Nutrition({
      nutrition: {
        input_sets: [
          { per: 'serving', nutrients: { proteins: { value: 9 } } },
          { per: '100g', nutrients: { proteins: { value: 3 } } },
        ],
      },
    } as any);
    expect(result?.proteins_100g).toBe(3);
  });

  it('returns null when every input set is per serving', () => {
    expect(
      getNutrimentsFromV3Nutrition({
        nutrition: { input_sets: [{ per: 'serving', nutrients: { proteins: { value: 9 } } }] },
      } as any)
    ).toBeNull();
  });
});

describe('openFoodFactsMapper', () => {
  describe('getNutrimentValue', () => {
    it('prefers _100g over _serving, the bare key and _value', () => {
      const nutriments = {
        proteins_100g: 10,
        proteins_serving: 4,
        proteins: 99,
        proteins_value: 77,
      };
      expect(getNutrimentValue(nutriments, 'proteins')).toBe(10);
      expect(getNutrimentValue({ proteins: 99, proteins_value: 77 }, 'proteins')).toBe(99);
      expect(getNutrimentValue({ proteins_value: 77 }, 'proteins')).toBe(77);
    });

    it('returns undefined when only per-serving values exist, never reading them as per 100 g', () => {
      expect(getNutrimentValue({ proteins_serving: 4, proteins: 99 }, 'proteins')).toBeUndefined();
      expect(getNutrimentValue({ proteins_serving: 4 }, 'proteins')).toBeUndefined();
      expect(
        getNutrimentValue({ proteins_serving: 4, proteins_value: 77 }, 'proteins')
      ).toBeUndefined();
    });

    it('parses comma decimal separators, as OFF stores EU-formatted strings', () => {
      expect(getNutrimentValue({ fat_100g: '12,5' }, 'fat')).toBe(12.5);
    });

    it('returns undefined for a missing or unparseable nutriment', () => {
      expect(getNutrimentValue({}, 'fat')).toBeUndefined();
      expect(getNutrimentValue({ fat_100g: 'n/a' }, 'fat')).toBeUndefined();
      expect(getNutrimentValue({ fat_100g: null }, 'fat')).toBeUndefined();
    });
  });

  describe('resolveOpenFoodFactsFiberPer100g', () => {
    it('prefers the direct fiber nutriment', () => {
      expect(
        resolveOpenFoodFactsFiberPer100g({
          fiber_100g: 4,
          'carbohydrates-total_100g': 30,
          carbohydrates_100g: 20,
        })
      ).toBe(4);
    });

    it('derives fiber from carbohydrates-total minus carbohydrates when no direct fiber exists', () => {
      expect(
        resolveOpenFoodFactsFiberPer100g({
          'carbohydrates-total_100g': 30,
          carbohydrates_100g: 22,
        })
      ).toBe(8);
    });

    it('clamps a negative derived fiber to 0 rather than propagating bad data', () => {
      expect(
        resolveOpenFoodFactsFiberPer100g({
          'carbohydrates-total_100g': 10,
          carbohydrates_100g: 25,
        })
      ).toBe(0);
    });

    it('falls back to 0 when neither path is available', () => {
      expect(resolveOpenFoodFactsFiberPer100g({})).toBe(0);
    });
  });

  describe('parseOpenFoodFactsNutritionPer100g — off-mixed carbs normalisation', () => {
    it('step 1: prefers the explicit carbohydrates-total nutriment and never adds fiber on top', () => {
      const { nutrition } = parseOpenFoodFactsNutritionPer100g(
        carbsCase({ 'carbohydrates-total_100g': 34, 'energy-kcal_100g': 179 }) as any
      );
      expect(nutrition.carbs).toBe(34);
    });

    it('step 2: keeps carbs as-is when the stated label energy clearly fits the total interpretation', () => {
      const { nutrition } = parseOpenFoodFactsNutritionPer100g(
        carbsCase({ 'energy-kcal_100g': 155 }) as any
      );
      expect(nutrition.carbs).toBe(30);
    });

    it('step 2: adds fiber when the stated label energy clearly fits the net interpretation', () => {
      const { nutrition } = parseOpenFoodFactsNutritionPer100g(
        carbsCase({ 'energy-kcal_100g': 179 }) as any
      );
      expect(nutrition.carbs).toBe(36);
    });

    it('step 3: falls back to the EU/net default when the stated energy is ambiguous', () => {
      const { nutrition } = parseOpenFoodFactsNutritionPer100g(
        carbsCase({ 'energy-kcal_100g': 167 }) as any
      );
      expect(nutrition.carbs).toBe(36);
    });

    it('step 3: falls back to net when the product states no energy at all', () => {
      const { nutrition } = parseOpenFoodFactsNutritionPer100g(carbsCase({}) as any);
      expect(nutrition.carbs).toBe(36);
    });

    it('leaves carbs untouched when there is no fiber (the interpretations coincide)', () => {
      const { nutrition } = parseOpenFoodFactsNutritionPer100g({
        nutriments: { carbohydrates_100g: 30, fiber_100g: 0, 'energy-kcal_100g': 120 },
      } as any);
      expect(nutrition.carbs).toBe(30);
      expect(nutrition.fiber).toBe(0);
    });

    it('normalises carbs before inferring display calories when energy is missing', () => {
      const parsed = parseOpenFoodFactsNutritionPer100g(carbsCase({}) as any);
      expect(parsed.roundedCaloriesForDisplay).toBe(179);
      expect(parsed.nutrition.calories).toBe(0);
      expect(parsed.availability.calories).toBe(false);
    });
  });

  describe('parseOpenFoodFactsNutritionPer100g — availability and empty products', () => {
    it('reports which core macros the product actually carried', () => {
      const { availability } = parseOpenFoodFactsNutritionPer100g({
        nutriments: { 'energy-kcal_100g': 120, proteins_100g: 5 },
      } as any);
      expect(availability).toEqual({ calories: true, protein: true, carbs: false, fat: false });
    });

    it('returns all-zero nutrition and no availability for a product without nutriments', () => {
      const parsed = parseOpenFoodFactsNutritionPer100g({} as any);
      expect(parsed.nutrition.carbs).toBe(0);
      expect(parsed.nutrition.calories).toBe(0);
      expect(parsed.availability).toEqual({
        calories: false,
        protein: false,
        carbs: false,
        fat: false,
      });
      expect(parsed.allNutriments).toEqual({});
      expect(parsed.roundedCaloriesForDisplay).toBe(0);
    });

    it('clamps negative core macros to 0', () => {
      const { nutrition } = parseOpenFoodFactsNutritionPer100g({
        nutriments: { proteins_100g: -5, carbohydrates_100g: -10, fat_100g: -2, fiber_100g: 0 },
      } as any);
      expect(nutrition.protein).toBe(0);
      expect(nutrition.carbs).toBe(0);
      expect(nutrition.fat).toBe(0);
    });

    it('falls back to salt / 2.5 when sodium is absent', () => {
      const { nutrition } = parseOpenFoodFactsNutritionPer100g({
        nutriments: { salt_100g: 1.2 },
      } as any);
      expect(nutrition.micros?.sodium).toBeCloseTo(0.48, 6);
      expect(nutrition.salt).toBe(1.2);
      expect(nutrition.micros?.sodium).toBeCloseTo(0.48, 6);
    });

    it('enforces alcohol_unit === g and excludes % vol from both nutrition and micros', () => {
      const beer = parseOpenFoodFactsNutritionPer100g({
        nutriments: {
          'energy-kcal_100g': 43,
          proteins_100g: 0.5,
          carbohydrates_100g: 3.5,
          fat_100g: 0,
          alcohol_100g: 5,
          alcohol_unit: '% vol',
        },
      } as any);
      expect(beer.nutrition.micros?.alcohol).toBeUndefined();
      expect(beer.nutrition.micros).toBeUndefined();

      const spirits = parseOpenFoodFactsNutritionPer100g({
        nutriments: {
          alcohol_100g: 32,
          alcohol_unit: 'g',
        },
      } as any);
      expect(spirits.nutrition.micros?.alcohol).toBe(32);
      expect(spirits.nutrition.micros).toEqual({ alcohol: 32 });
    });

    it('includes full vitamins and minerals from V3 aggregated_set and nutriments_estimated', () => {
      const v3 = parseOpenFoodFactsNutritionPer100g({
        nutrition: {
          aggregated_set: {
            proteins: { value: 3 },
            sugars: { value: 5 },
            calcium: { value: 0.12 },
            'vitamin-c': { value: 0.015 },
          },
        },
      } as any);
      expect(v3.nutrition.micros).toEqual({
        sugar: 5,
        calcium: 0.12,
        vitaminC: 0.015,
      });

      const estimated = parseOpenFoodFactsNutritionPer100g({
        nutriments_estimated: {
          'energy-kcal_100g': 100,
          'vitamin-d_100g': 0.00001,
          iron_100g: 0.003,
        },
      } as any);
      expect(estimated.nutrition.micros).toEqual({
        vitaminD: 0.00001,
        iron: 0.003,
      });
    });
  });

  describe('getNutrimentsWithFallback', () => {
    it('uses nutriments_estimated when the product has no measured nutriments, flagging isEstimated', () => {
      const result = getNutrimentsWithFallback({
        nutriments_estimated: { carbohydrates_100g: 12 },
      } as any);
      expect(result).toMatchObject({ carbohydrates_100g: 12, isEstimated: true });
    });

    it('does not flag isEstimated when measured nutriments are present', () => {
      const result = getNutrimentsWithFallback({
        nutriments: { carbohydrates_100g: 20 },
      } as any);
      expect(result).toMatchObject({ carbohydrates_100g: 20, isEstimated: false });
    });

    it('returns null when the product carries no nutrient data in any shape', () => {
      expect(getNutrimentsWithFallback({} as any)).toBeNull();
    });
  });

  describe('extractLabelsFromOFFProduct', () => {
    it('reads vegan / vegetarian / palm-oil as three-state values from the analysis tags', () => {
      expect(
        extractLabelsFromOFFProduct({
          ingredients_analysis_tags: ['en:vegan', 'en:non-vegetarian', 'en:palm-oil'],
        })
      ).toEqual({ vegan: true, vegetarian: false, palmOilFree: false });
    });

    it('leaves an unknown three-state label out entirely rather than defaulting it to false', () => {
      const labels = extractLabelsFromOFFProduct({ labels_tags: ['en:organic'] });
      expect(labels).toEqual({ organic: true });
      expect(labels).not.toHaveProperty('vegan');
    });

    it('treats organic / fair-trade as true-or-absent, accepting both tag spellings', () => {
      expect(
        extractLabelsFromOFFProduct({ labels_tags: ['en:eu-organic', 'en:fairtrade'] })
      ).toEqual({ organic: true, fairTrade: true });
    });

    it('returns undefined when the product carries no tags, or only irrelevant ones', () => {
      expect(extractLabelsFromOFFProduct({})).toBeUndefined();
      expect(extractLabelsFromOFFProduct({ labels_tags: ['en:no-gluten'] })).toBeUndefined();
    });
  });

  describe('getOffDisplayQuality', () => {
    it('normalises OFF field names and lowercases the mixed-case letter grades', () => {
      expect(
        getOffDisplayQuality({
          nutriscore_grade: 'B',
          ecoscore_grade: 'C',
          nova_group: 4,
          ingredients_analysis_tags: ['en:vegan'],
        })
      ).toEqual({
        nutriScore: 'b',
        ecoScore: 'c',
        novaGroup: 4,
        labels: { vegan: true },
      });
    });

    it('ignores non-string grades, non-numeric nova groups and empty strings', () => {
      expect(
        getOffDisplayQuality({ nutriscore_grade: '', ecoscore_grade: 3, nova_group: '4' })
      ).toBeUndefined();
    });

    it('returns undefined for a missing product or one with no quality data', () => {
      expect(getOffDisplayQuality(null)).toBeUndefined();
      expect(getOffDisplayQuality(undefined)).toBeUndefined();
      expect(getOffDisplayQuality({})).toBeUndefined();
    });

    it('still returns a quality object when only one badge is present', () => {
      expect(getOffDisplayQuality({ nova_group: 1 })).toEqual({
        nutriScore: undefined,
        ecoScore: undefined,
        novaGroup: 1,
        labels: undefined,
      });
    });
  });

  describe('mapOpenFoodFactsProduct', () => {
    it('sets the category from the generic name, trimmed, and omits it when empty', () => {
      const withName = mapOpenFoodFactsProduct({
        code: '1',
        product_name: 'Porridge',
        generic_name: '  Oat porridge ',
        nutriments: { 'energy-kcal_100g': 370 },
      } as any);
      expect(withName.category).toBe('Oat porridge');

      const blank = mapOpenFoodFactsProduct({
        code: '2',
        product_name: 'Porridge',
        generic_name: '   ',
        nutriments: { 'energy-kcal_100g': 370 },
      } as any);
      expect(blank.category).toBeUndefined();
    });

    it('carries the normalised quality badges onto the unified result under the OFF source', () => {
      const result = mapOpenFoodFactsProduct({
        code: '1234',
        product_name: 'Test bar',
        nutriscore_grade: 'A',
        ecoscore_grade: 'B',
        nova_group: 2,
        labels_tags: ['en:organic'],
        nutriments: { 'energy-kcal_100g': 150 },
      } as any);

      expect(result.source).toBe('openfood');
      expect(result.nutriscore).toBe('a');
      expect(result.ecoscore).toBe('b');
      expect(result.novaGroup).toBe(2);
      expect(result.labels).toEqual({ organic: true });
    });

    it('leaves the badge fields undefined for a product with no quality data', () => {
      const result = mapOpenFoodFactsProduct({
        code: '999',
        product_name: 'Plain',
        nutriments: { 'energy-kcal_100g': 100 },
      } as any);

      expect(result.nutriscore).toBeUndefined();
      expect(result.ecoscore).toBeUndefined();
      expect(result.novaGroup).toBeUndefined();
      expect(result.labels).toBeUndefined();
    });

    it('normalises the displayed carbs through the off-mixed rule', () => {
      const result = mapOpenFoodFactsProduct(carbsCase({ 'energy-kcal_100g': 179 }) as any);
      expect(result.carbs).toBe(36);
      expect(result.fiber).toBe(6);
    });

    it('reuses parsed micros for vitamins, minerals, and alcohol_unit gating', () => {
      const result = mapOpenFoodFactsProduct({
        code: '777',
        product_name: 'Fortified drink',
        nutriments: {
          'energy-kcal_100g': 40,
          calcium_100g: 0.12,
          'vitamin-c_100g': 0.03,
          alcohol_100g: 4.5,
          alcohol_unit: '% vol',
        },
      } as any);

      expect(result.nutriments?.vitamins).toMatchObject({ vitaminC: 0.03 });
      expect(result.nutriments?.minerals).toMatchObject({ calcium: 0.12 });
      expect(result.nutriments?.macronutrients?.alcohol).toBeUndefined();
    });
  });

  describe('getProductName (string wrapper)', () => {
    it('returns the resolved name for an OFF product', () => {
      expect(getProductName({ product_name: 'Granola' } as any)).toBe('Granola');
    });

    it('falls back to the localized unknown-food label', () => {
      expect(getProductName(null)).toBe(i18n.t('food.unknownFood'));
    });
  });
});

describe('Open Food Facts per-serving only products', () => {
  it('leaves per-serving values out of the per 100 g nutrition', () => {
    const { nutrition } = parseOpenFoodFactsNutritionPer100g({
      nutriments: {
        proteins_serving: 20,
        carbohydrates_serving: 30,
        fat_serving: 5,
        'energy-kcal_serving': 300,
      },
    } as any);
    expect(nutrition.protein).toBe(0);
    expect(nutrition.carbs).toBe(0);
    expect(nutrition.fat).toBe(0);
  });
});

describe('Open Food Facts impossible micronutrients', () => {
  it('drops a zinc value stated in grams beyond its ceiling and keeps a plausible iron value', () => {
    const { nutrition } = parseOpenFoodFactsNutritionPer100g({
      nutriments: { zinc_100g: 0.32, iron_100g: 0.003 },
    } as any);
    expect(nutrition.micros?.zinc).toBeUndefined();
    expect(nutrition.micros?.iron).toBeCloseTo(0.003, 10);
  });

  it('leaves micros undefined when every micronutrient is impossible', () => {
    const { nutrition } = parseOpenFoodFactsNutritionPer100g({
      nutriments: { zinc_100g: 0.32 },
    } as any);
    expect(nutrition.micros).toBeUndefined();
  });
});

describe('Open Food Facts milligram minerals', () => {
  it('stores calcium stated in milligrams as grams', () => {
    const { nutrition } = parseOpenFoodFactsNutritionPer100g({
      nutriments: { calcium_100g: 140 },
    } as any);
    expect(nutrition.micros?.calcium).toBeCloseTo(0.14, 10);
  });
});
