import {
  areCoreMacrosEffectivelyZero,
  EMPTY_PRODUCT_NUTRITION,
  inferBarcodeNutritionSource,
  microsFromNutrition,
  parseCoreMacrosFromAlternateSource,
  parsePlainNutrimentsNutritionPer100g,
  parseProductNutritionPer100g,
} from '@/utils/externalFoodProduct';
import { mapOpenFoodFactsProduct } from '@/utils/openFoodFactsMapper';

describe('externalFoodProduct nutrition parsing', () => {
  describe('inferBarcodeNutritionSource — ai', () => {
    it('returns ai when the search product is an AI label product', () => {
      expect(inferBarcodeNutritionSource(null, { source: 'ai' })).toBe('ai');
    });
  });

  describe('parseProductNutritionPer100g — usda', () => {
    it('reads raw foodNutrients per 100g and converts minerals from mg to g', () => {
      const product = {
        dataType: 'Foundation',
        foodNutrients: [
          { nutrientNumber: '1008', value: 250 },
          { nutrientNumber: '1003', value: 12 },
          { nutrientNumber: '1005', value: 30 },
          { nutrientNumber: '1004', value: 8 },
          { nutrientNumber: '1079', value: 4 },
          { nutrientNumber: '1093', value: 500 },
        ],
      };

      const result = parseProductNutritionPer100g('usda', product);
      expect(result.calories).toBe(250);
      expect(result.protein).toBe(12);
      expect(result.carbs).toBe(30);
      expect(result.fat).toBe(8);
      expect(result.fiber).toBe(4);
      expect(result.sodium).toBeCloseTo(0.5, 6);
    });

    it('keeps Branded foodNutrients as already per 100g without rescaling by servingSize', () => {
      const product = {
        dataType: 'Branded',
        servingSize: 50,
        foodNutrients: [{ nutrientNumber: '1008', value: 100 }],
      };

      expect(parseProductNutritionPer100g('usda', product).calories).toBe(100);
    });

    it('falls back across legacy nutrient numbers', () => {
      const product = {
        foodNutrients: [{ number: '208', value: 90 }],
      };
      expect(parseProductNutritionPer100g('usda', product).calories).toBe(90);
    });

    it('preserves full USDA vitamins/minerals and honors FDC 4-digit unitName', () => {
      const product = {
        dataType: 'Branded',
        foodNutrients: [
          { nutrientNumber: '1008', value: 120 },
          { nutrientNumber: '1093', unitName: 'G', value: 0.25 },
          { nutrientNumber: '1087', unitName: 'MG', value: 150 },
          { nutrientNumber: '401', unitName: 'MG', value: 45 },
          { nutrientNumber: '2000', unitName: 'G', value: -3 },
        ],
      };

      const nutrition = parseProductNutritionPer100g('usda', product);
      expect(nutrition.sodium).toBeCloseTo(0.25, 9);
      expect(nutrition.sugar).toBeUndefined();
      expect(microsFromNutrition(nutrition)).toEqual({
        sodium: 0.25,
        calcium: 0.15,
        vitaminC: 0.045,
      });
    });
  });

  describe('parseProductNutritionPer100g — musclog', () => {
    it('maps musclog macros and leaves the untracked trace micros unknown', () => {
      const product = {
        kcal: 180,
        protein: 9,
        carbs: 22,
        fat: 6,
        fiber: 3,
        other_nutrients: { sugar: 11, saturated_fat: 2, sodium: 0.4 },
      };

      const result = parseProductNutritionPer100g('musclog', product);
      expect(result).toMatchObject({
        calories: 180,
        protein: 9,
        carbs: 25,
        fat: 6,
        fiber: 3,
        sugar: 11,
        saturatedFat: 2,
        sodium: 0.4,
      });
      for (const key of ['alcohol', 'potassium', 'magnesium', 'zinc'] as const) {
        expect(result[key]).toBeUndefined();
      }
    });
  });

  describe('micronutrients the source did not state', () => {
    const unstated = [
      'sugar',
      'saturatedFat',
      'sodium',
      'alcohol',
      'potassium',
      'magnesium',
      'zinc',
    ] as const;
    const sources = [
      ['usda', { foodNutrients: [{ nutrientNumber: '1008', value: 100 }] }],
      ['musclog', { kcal: 100, other_nutrients: { sugar: '' } }],
      ['openfood', { nutriments: { 'energy-kcal_100g': 100 } }],
      ['cnf', { nutrition: { calories: 100 } }],
    ] as const;

    it.each(sources)('stays unknown for %s', (source, product) => {
      const nutrition = parseProductNutritionPer100g(source, product as any);
      for (const key of unstated) {
        expect(nutrition[key]).toBeUndefined();
      }

      expect(microsFromNutrition(nutrition)).toEqual({});
    });

    it.each([
      [
        'usda',
        {
          foodNutrients: [
            { nutrientNumber: '269', value: 0 },
            { nutrientNumber: '307', value: 0 },
          ],
        },
      ],
      ['musclog', { sugar: 0, sodium: '0' }],
      ['openfood', { nutriments: { sugars_100g: 0, sodium_100g: 0 } }],
      ['cnf', { nutrition: { sugar: 0, sodium: 0 } }],
    ] as const)('keeps a stated zero for %s', (source, product) => {
      expect(microsFromNutrition(parseProductNutritionPer100g(source, product as any))).toEqual({
        sugar: 0,
        sodium: 0,
      });
    });

    it('stays unknown for plain nutriments', () => {
      const nutrition = parsePlainNutrimentsNutritionPer100g({
        nutriments: { 'energy-kcal_100g': 100 },
      } as any);
      expect(microsFromNutrition(nutrition!)).toEqual({});
    });

    it('does not let missing v3 fields mask the stated ones', () => {
      const nutrition = parseProductNutritionPer100g('openfood', {
        nutrition: { aggregated_set: { proteins: { value: 7 }, sugars: { value: 3 } } },
      } as any);
      expect(nutrition.protein).toBe(7);
      expect(nutrition.sugar).toBe(3);
      expect(nutrition.sodium).toBeUndefined();
    });
  });

  describe('parseProductNutritionPer100g — openfood', () => {
    it('reads _100g nutriments and direct fiber', () => {
      const product = {
        nutriments: {
          'energy-kcal_100g': 200,
          proteins_100g: 10,
          carbohydrates_100g: 20,
          fat_100g: 5,
          fiber_100g: 2,
          sugars_100g: 8,
          'saturated-fat_100g': 1,
          sodium_100g: 0.3,
        },
      };

      const result = parseProductNutritionPer100g('openfood', product);
      expect(result.calories).toBe(200);
      expect(result.fiber).toBe(2);
      expect(result.sugar).toBe(8);
      expect(result.sodium).toBeCloseTo(0.3, 6);
    });

    it('derives fiber from total-minus-net carbs when no direct fiber is present', () => {
      const product = {
        nutriments: {
          'carbohydrates-total_100g': 25,
          carbohydrates_100g: 20,
        },
      };
      expect(parseProductNutritionPer100g('openfood', product).fiber).toBe(5);
    });

    it('keeps _100g carbs as total when the stated energy matches the total interpretation', () => {
      const product = {
        nutriments: {
          'energy-kcal_100g': 100,
          proteins_100g: 3,
          carbohydrates_100g: 20,
          fat_100g: 2,
          fiber_100g: 5,
        },
      };

      expect(parseProductNutritionPer100g('openfood', product).carbs).toBe(20);
    });

    it('returns all-zero nutrition when no nutriments are available', () => {
      expect(parseProductNutritionPer100g('openfood', {})).toEqual(EMPTY_PRODUCT_NUTRITION);
    });

    it('does not save alcohol_unit "% vol" via effectiveMicrosPer100g', () => {
      const nutrition = parseProductNutritionPer100g('openfood', {
        nutriments: {
          'energy-kcal_100g': 45,
          alcohol_100g: 5,
          alcohol_unit: '% vol',
          calcium_100g: 0.01,
        },
      });

      expect(nutrition.alcohol).toBeUndefined();
      expect(microsFromNutrition(nutrition)).toEqual({ calcium: 0.01 });
    });

    it('preserves OFF V3 aggregated_set and nutriments_estimated vitamins/minerals on parse and save', () => {
      const v3Nutrition = parseProductNutritionPer100g('openfood', {
        nutrition: {
          aggregated_set: {
            proteins: { value: 4 },
            calcium: { value: 0.12 },
            'vitamin-c': { value_per_100g: 0.025 },
          },
        },
      } as any);

      expect(v3Nutrition.micros).toEqual({ calcium: 0.12, vitaminC: 0.025 });
      expect(microsFromNutrition(v3Nutrition)).toEqual({ calcium: 0.12, vitaminC: 0.025 });

      const estimatedNutrition = parseProductNutritionPer100g('openfood', {
        nutriments_estimated: {
          'energy-kcal_100g': 100,
          iron_100g: 0.004,
          'vitamin-d_100g': 0.00001,
        },
      } as any);

      expect(estimatedNutrition.micros).toEqual({ iron: 0.004, vitaminD: 0.00001 });
      expect(microsFromNutrition(estimatedNutrition)).toEqual({ iron: 0.004, vitaminD: 0.00001 });
    });
  });

  describe('mapOpenFoodFactsProduct', () => {
    it('uses the shared _100g parser for Open Food Facts display macros', () => {
      const product = {
        code: 'off-100g-total',
        product_name: 'US label product',
        nutriments: {
          'energy-kcal_100g': 100,
          proteins_100g: 3,
          carbohydrates_100g: 20,
          fat_100g: 2,
          fiber_100g: 5,
        },
      };

      const result = mapOpenFoodFactsProduct(product as any);
      expect(result.calories).toBe(100);
      expect(result.carbs).toBe(20);
      expect(result.fiber).toBe(5);
    });
  });

  describe('parsePlainNutrimentsNutritionPer100g', () => {
    it('keeps source-less AI label carbs raw instead of applying OFF normalization', () => {
      const product = {
        nutriments: {
          'energy-kcal_100g': 100,
          proteins_100g: 3,
          carbohydrates_100g: 20,
          fat_100g: 2,
          fiber_100g: 5,
        },
      };

      expect(parsePlainNutrimentsNutritionPer100g(product)).toMatchObject({
        calories: 100,
        protein: 3,
        carbs: 20,
        fat: 2,
        fiber: 5,
      });
    });

    it('converts salt to sodium by dividing by 2.5 when sodium is absent', () => {
      const product = {
        nutriments: {
          'energy-kcal_100g': 100,
          salt_100g: 2.5,
        },
      };

      expect(parsePlainNutrimentsNutritionPer100g(product)?.sodium).toBeCloseTo(1, 6);
    });
  });

  describe('microsFromNutrition', () => {
    it('keeps stated zeros and drops unknown, negative, or non-finite values', () => {
      expect(
        microsFromNutrition({
          sugar: 8,
          saturatedFat: 0,
          sodium: 0.3,
          alcohol: 0,
          potassium: 2,
          magnesium: Number.NaN,
          zinc: 0.5,
          micros: {
            calcium: 0.12,
            vitaminC: -1,
            sugar: 99,
          },
        })
      ).toEqual({
        calcium: 0.12,
        sugar: 8,
        saturatedFat: 0,
        sodium: 0.3,
        alcohol: 0,
        potassium: 2,
        zinc: 0.5,
      });
    });

    it('preserves full CNF micronutrients through microsFromNutrition', () => {
      const nutrition = parseProductNutritionPer100g('cnf', {
        source: 'cnf',
        foodCode: 7215,
        name: 'Apple',
        groupName: 'Fruits',
        comment: '',
        nutrition: {
          calories: 58,
          protein: 0.4,
          carbs: 13.6,
          fat: 0.2,
          fiber: 2.8,
          vitaminC: 0.0046,
          transFat: 0,
        },
        measures: [],
      });

      expect(microsFromNutrition(nutrition)).toEqual({
        vitaminC: 0.0046,
        transFat: 0,
      });
    });
  });

  describe('parseCoreMacrosFromAlternateSource', () => {
    it('returns the core macros for a successful product state', () => {
      const state = {
        status: 'success' as const,
        product: {
          product_name: 'Test',
          nutriments: {
            'energy-kcal_100g': 150,
            proteins_100g: 7,
            carbohydrates_100g: 18,
            fat_100g: 4,
            fiber_100g: 1,
          },
        },
      };

      expect(parseCoreMacrosFromAlternateSource(state as any)).toEqual({
        calories: 150,
        protein: 7,
        carbs: 19,
        fat: 4,
        fiber: 1,
      });
    });

    it('returns null for error / null states', () => {
      expect(parseCoreMacrosFromAlternateSource(null)).toBeNull();
      expect(
        parseCoreMacrosFromAlternateSource({ status: 'error', error: { message: 'x' } })
      ).toBeNull();
    });
  });

  describe('areCoreMacrosEffectivelyZero', () => {
    it('is true when every core macro is effectively zero', () => {
      expect(
        areCoreMacrosEffectivelyZero({ calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 })
      ).toBe(true);
    });

    it('is false when any core macro is non-zero', () => {
      expect(
        areCoreMacrosEffectivelyZero({ calories: 0, protein: 3, carbs: 0, fat: 0, fiber: 0 })
      ).toBe(false);
    });
  });
});
