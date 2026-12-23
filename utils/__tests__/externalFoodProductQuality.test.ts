import {
  extractExternalProductMeasures,
  getExternalProductDisplayQuality,
  getProductBarcodeFromSearchProduct,
  hasNoOffNutritionData,
  inferBarcodeNutritionSource,
  isSuccessExternalProductDetails,
  parseServingSizeFromProduct,
  resolveExternalFoodSource,
} from '@/utils/externalFoodProduct';

const offDetails = {
  status: 'success',
  product: {
    product_name: 'Chocolate bar',
    nutriscore_grade: 'E',
    ecoscore_grade: 'D',
    nova_group: 4,
    ingredients_analysis_tags: ['en:vegetarian'],
    nutriments: { 'energy-kcal_100g': 540 },
  },
} as any;

const musclogDetails = {
  status: 'success',
  source: 'musclog',
  product: { name: 'Volkorenbrood', nutriscore: 'A', novagroup: '2', organic: true },
} as any;

const usdaDetails = {
  status: 'success',
  source: 'usda',
  product: { fdcId: 12345, description: 'Rolled oats' },
} as any;

describe('externalFoodProduct — source resolution and quality dispatch', () => {
  describe('inferBarcodeNutritionSource', () => {
    it('honours an explicit source on the details state', () => {
      expect(inferBarcodeNutritionSource(usdaDetails, null)).toBe('usda');
      expect(inferBarcodeNutritionSource(musclogDetails, null)).toBe('musclog');
      expect(
        inferBarcodeNutritionSource({ status: 'success', source: 'openfood' } as any, null)
      ).toBe('openfood');
    });

    it('falls back to the search product source when the details state carries none', () => {
      expect(inferBarcodeNutritionSource(null, { source: 'usda' })).toBe('usda');
      expect(inferBarcodeNutritionSource(null, { source: 'musclog' })).toBe('musclog');
      expect(
        inferBarcodeNutritionSource({ status: 'failure' } as any, { source: 'openfood' })
      ).toBe('openfood');
    });

    it('recognises an OFF detail state by its product shape when nothing is tagged', () => {
      expect(inferBarcodeNutritionSource(offDetails, null)).toBe('openfood');
    });

    it('returns null when the source genuinely cannot be determined', () => {
      expect(inferBarcodeNutritionSource(null, null)).toBeNull();
      expect(inferBarcodeNutritionSource({ status: 'failure', code: '123' }, null)).toBeNull();
      expect(
        inferBarcodeNutritionSource({ status: 'error', error: { message: 'boom' } }, {})
      ).toBeNull();
    });

    it('ignores an unrecognised source tag instead of trusting it', () => {
      expect(
        inferBarcodeNutritionSource({ status: 'success', source: 'fatsecret' } as any, null)
      ).toBeNull();
    });
  });

  describe('resolveExternalFoodSource', () => {
    it('reuses the inferred source whenever there is one', () => {
      expect(resolveExternalFoodSource(usdaDetails, null)).toBe('usda');
      expect(resolveExternalFoodSource(musclogDetails, null)).toBe('musclog');
      expect(resolveExternalFoodSource(offDetails, null)).toBe('openfood');
    });

    it('falls back to a USDA product shape (fdcId) when nothing is tagged', () => {
      expect(resolveExternalFoodSource(null, { fdcId: 999 })).toBe('usda');
      expect(
        resolveExternalFoodSource({ status: 'success', product: { fdcId: 999 } } as any, null)
      ).toBe('usda');
    });

    it('falls back to a source tag carried on the nested product', () => {
      expect(
        resolveExternalFoodSource(
          { status: 'failure', product: { source: 'musclog', name: 'Kaas' } } as any,
          null
        )
      ).toBe('musclog');
    });

    it('never returns null — the save path must write the product under some source', () => {
      expect(resolveExternalFoodSource(null, null)).toBe('openfood');
      expect(resolveExternalFoodSource({ status: 'failure' }, {})).toBe('openfood');
    });
  });

  describe('getExternalProductDisplayQuality', () => {
    it('reads Open Food Facts badges through the OFF normaliser', () => {
      expect(getExternalProductDisplayQuality('openfood', offDetails)).toEqual({
        nutriScore: 'e',
        ecoScore: 'd',
        novaGroup: 4,
        labels: { vegetarian: true },
      });
    });

    it('reads Musclog badges through the Musclog normaliser', () => {
      expect(getExternalProductDisplayQuality('musclog', musclogDetails)).toEqual({
        nutriScore: 'a',
        novaGroup: 2,
        labels: { organic: true },
      });
    });

    it('resolves USDA to undefined instead of sniffing another provider’s field names', () => {
      const contaminated = {
        status: 'success',
        source: 'usda',
        product: { fdcId: 1, description: 'X', nutriscore_grade: 'a', nova_group: 1 },
      } as any;

      expect(getExternalProductDisplayQuality('usda', contaminated)).toBeUndefined();
    });

    it('returns undefined when the source is unknown, even for a readable OFF product', () => {
      expect(getExternalProductDisplayQuality(null, offDetails)).toBeUndefined();
    });

    it('returns undefined when the details state has no product to read', () => {
      expect(getExternalProductDisplayQuality('openfood', null)).toBeUndefined();
      expect(getExternalProductDisplayQuality('openfood', { status: 'failure' })).toBeUndefined();
      expect(
        getExternalProductDisplayQuality('openfood', { status: 'success', product: null } as any)
      ).toBeUndefined();
    });

    it('refuses an OFF payload that is not a successful food product state', () => {
      const nonFood = {
        status: 'success',
        product: { product_type: 'beauty', product_name: 'Face cream', nutriscore_grade: 'a' },
      } as any;

      expect(getExternalProductDisplayQuality('openfood', nonFood)).toBeUndefined();
    });

    it('composes with the inference step so a call site never re-derives the source', () => {
      const source = inferBarcodeNutritionSource(musclogDetails, null);
      expect(getExternalProductDisplayQuality(source, musclogDetails)).toMatchObject({
        nutriScore: 'a',
      });
    });
  });

  describe('getProductBarcodeFromSearchProduct', () => {
    it('prefers the OFF code and falls back to the USDA gtinUpc', () => {
      expect(getProductBarcodeFromSearchProduct({ code: '111', gtinUpc: '222' })).toBe('111');
      expect(getProductBarcodeFromSearchProduct({ gtinUpc: '222' })).toBe('222');
    });

    it('returns an empty string for a missing or non-object product', () => {
      expect(getProductBarcodeFromSearchProduct(null)).toBe('');
      expect(getProductBarcodeFromSearchProduct('123')).toBe('');
      expect(getProductBarcodeFromSearchProduct({})).toBe('');
    });
  });

  describe('parseServingSizeFromProduct', () => {
    it('prefers the grams or ml (including decimals) inside parentheses over a leading count', () => {
      expect(parseServingSizeFromProduct({ serving_size: '1 bar (45 g)' })).toBe(45);
      expect(parseServingSizeFromProduct({ serving_size: '2 slices (56.5g)' })).toBe(56.5);
      expect(parseServingSizeFromProduct({ serving_size: '1 cup (240 ml)' })).toBe(240);
    });

    it('parses direct g/ml measurements including decimals', () => {
      expect(parseServingSizeFromProduct({ serving_size: '30g' })).toBe(30);
      expect(parseServingSizeFromProduct({ serving_size: '56.5 g' })).toBe(56.5);
      expect(parseServingSizeFromProduct({ serving_size: '240 ml' })).toBe(240);
    });

    it('returns default 100 when only a bare count with no g/ml unit is present', () => {
      expect(parseServingSizeFromProduct({ serving_size: '1 bar' })).toBe(100);
      expect(parseServingSizeFromProduct({ serving_size: '2 slices' })).toBe(100);
    });

    it('builds the string from the USDA servingSize fields when serving_size is absent', () => {
      expect(parseServingSizeFromProduct({ servingSize: 55, servingSizeUnit: 'g' })).toBe(55);
    });

    it('returns undefined when there is no usable number', () => {
      expect(parseServingSizeFromProduct(null)).toBeUndefined();
      expect(parseServingSizeFromProduct({})).toBeUndefined();
      expect(parseServingSizeFromProduct({ serving_size: 'one portion' })).toBeUndefined();
      expect(parseServingSizeFromProduct({ serving_size: '0 g' })).toBeUndefined();
    });
  });

  describe('extractExternalProductMeasures', () => {
    it('returns CNF measures when given a CNF search product', () => {
      const cnf = {
        source: 'cnf',
        foodCode: 100,
        measures: [{ name: '1 cup', gramWeight: 240 }],
      };

      expect(extractExternalProductMeasures(null, cnf)).toEqual([
        { name: '1 cup', gramWeight: 240 },
      ]);
      expect(
        extractExternalProductMeasures(null, { source: 'cnf', foodCode: 101, measures: [] })
      ).toBeUndefined();
    });

    it('extracts and deduplicates USDA foodMeasures and foodPortions across search and details', () => {
      const searchProduct = {
        source: 'usda',
        _raw: {
          foodMeasures: [
            { disseminationText: '1 cup', gramWeight: 240 },
            { disseminationText: 'Invalid zero', gramWeight: 0 },
            { disseminationText: '', gramWeight: 50 },
          ],
        },
      };
      const details = {
        status: 'success' as const,
        source: 'usda' as const,
        product: {
          fdcId: 123,
          description: 'Oats',
          foodMeasures: [{ disseminationText: '1 cup dup', gramWeight: 240 }],
          foodPortions: [
            { portionDescription: '1 cup', gramWeight: 240 },
            { portionDescription: '1 tbsp', gramWeight: 15 },
            { modifier: 'serving', gramWeight: 40 },
            { portionDescription: 'missing weight' },
          ],
        },
      };

      expect(extractExternalProductMeasures(details as any, searchProduct)).toEqual([
        { name: '1 cup', gramWeight: 240 },
        { name: '1 tbsp', gramWeight: 15 },
        { name: 'serving', gramWeight: 40 },
      ]);
    });

    it('returns undefined when neither details nor search product carries valid measures', () => {
      expect(extractExternalProductMeasures(offDetails, null)).toBeUndefined();
      expect(extractExternalProductMeasures(null, { source: 'openfood' })).toBeUndefined();
    });
  });

  describe('hasNoOffNutritionData', () => {
    it('detects missing or flagged Open Food Facts nutrition data', () => {
      expect(hasNoOffNutritionData({ no_nutrition_data: 'on', nutriments: { a: 1 } })).toBe(true);
      expect(hasNoOffNutritionData({ no_nutrition_data: '1', nutriments: { a: 1 } })).toBe(true);
      expect(hasNoOffNutritionData({})).toBe(true);
      expect(hasNoOffNutritionData({ nutriments: {} })).toBe(true);
    });

    it('returns false for non-objects or populated nutriments', () => {
      expect(hasNoOffNutritionData(null)).toBe(false);
      expect(hasNoOffNutritionData(undefined)).toBe(false);
      expect(hasNoOffNutritionData({ nutriments: { 'energy-kcal_100g': 100 } })).toBe(false);
    });
  });

  describe('isSuccessExternalProductDetails', () => {
    it('narrows OFF, USDA, and Musclog success states', () => {
      expect(isSuccessExternalProductDetails(offDetails)).toBe(true);
      expect(isSuccessExternalProductDetails(usdaDetails)).toBe(true);
      expect(isSuccessExternalProductDetails(musclogDetails)).toBe(true);
      expect(isSuccessExternalProductDetails(null)).toBe(false);
      expect(isSuccessExternalProductDetails({ status: 'failure' })).toBe(false);
    });
  });
});
