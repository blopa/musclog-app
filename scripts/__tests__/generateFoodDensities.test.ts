import foodDensityReferencesData from '@/data/foodDensityReferences.json';
import foundationFoodDensitiesData from '@/data/foundationFoodDensities.json';
import commonFoundationFoods from '@/data/common_foundation_foods.json';
import usdaFoundationFoods from '@/data/usda_foundation_foods.json';

import matches from '../food-density-matches.json';

const lib = require('../food-density/lib.js');

describe('food density generator', () => {
  describe('parsing', () => {
    it('reads quoted CSV values with commas', () => {
      expect(lib.parseCsvLine('1,"cup, packed",236')).toEqual(['1', 'cup, packed', '236']);
    });

    it('turns rows into records keyed by the header', () => {
      expect(lib.parseCsv('a,b\n1,2\n3,4\n')).toEqual([
        { a: '1', b: '2' },
        { a: '3', b: '4' },
      ]);
    });

    it('drops parenthesised notes from a modifier', () => {
      expect(lib.normalizeModifier('Cup (8 fl oz)')).toBe('cup');
    });

    it('turns a cup portion into grams per millilitre', () => {
      const portion = lib.parsePortion({
        fdc_id: '1',
        modifier: 'cup',
        amount: '1',
        gram_weight: '236.588',
      });

      expect(portion.measure).toBe('cup');
      expect(portion.gramsPerMl).toBeCloseTo(1, 5);
    });

    it('skips portions that are not a volume', () => {
      expect(
        lib.parsePortion({ fdc_id: '1', modifier: 'slice', amount: '1', gram_weight: '30' })
      ).toBeNull();
      expect(
        lib.parsePortion({ fdc_id: '1', modifier: 'cup', amount: '0', gram_weight: '30' })
      ).toBeNull();
    });
  });

  describe('density', () => {
    const portions = (rows: { modifier: string; amount: string; gram_weight: string }[]) =>
      lib.groupPortionsByFood(rows.map((row) => ({ fdc_id: '7', ...row }))).get('7');

    it('takes the median of the plain household measures', () => {
      const found = lib.densityForFood(
        portions([
          { modifier: 'cup', amount: '1', gram_weight: '200' },
          { modifier: 'tbsp', amount: '1', gram_weight: '12.5' },
          { modifier: 'tsp', amount: '1', gram_weight: '4' },
        ]),
        undefined
      );

      expect(found.gramsPerMl).toBeCloseTo(0.845, 2);
      expect(found.portions).toHaveLength(3);
    });

    it('uses only the pinned modifiers when an entry names them', () => {
      const found = lib.densityForFood(
        portions([
          { modifier: 'cup', amount: '1', gram_weight: '100' },
          { modifier: 'cup, packed', amount: '1', gram_weight: '220' },
        ]),
        ['cup, packed']
      );

      expect(found.gramsPerMl).toBeCloseTo(0.93, 2);
    });

    it('answers null when no measure is usable', () => {
      expect(lib.densityForFood(undefined, undefined)).toBeNull();
    });

    it('builds both outputs from the match table', () => {
      const out = lib.buildOutputs(
        {
          references: [{ key: 'water', fdcIds: [7] }],
          foundationFoods: [{ externalId: 'abc', fdcId: 7 }],
        },
        [{ fdc_id: '7', modifier: 'cup', amount: '1', gram_weight: '236.588' }],
        [{ fdc_id: '7', description: 'Water' }]
      );

      expect(out.references.references[0].key).toBe('water');
      expect(out.references.references[0].gramsPerMl).toBeCloseTo(1, 3);
      expect(out.foundationDensities.abc.srLegacyFdcId).toBe(7);
    });

    it('refuses a source with no usable measure', () => {
      expect(() =>
        lib.buildOutputs(
          { references: [{ key: 'water', fdcIds: [9] }], foundationFoods: [] },
          [],
          []
        )
      ).toThrow(/no usable measure/);
    });
  });

  describe('committed data', () => {
    it('lists every reference of the match table, with sources', () => {
      const keys = foodDensityReferencesData.references.map((reference) => reference.key);

      expect(keys).toEqual(matches.references.map((entry: { key: string }) => entry.key));
      for (const reference of foodDensityReferencesData.references) {
        expect(reference.sources.length).toBeGreaterThan(0);
      }
    });

    it('keeps every value inside the generator bounds', () => {
      const values = [
        ...foodDensityReferencesData.references.flatMap((reference) => [
          reference.gramsPerMl,
          ...reference.sources.map((source) => source.gramsPerMl),
        ]),
        ...Object.values(foundationFoodDensitiesData).map((entry) => entry.gramsPerMl),
      ];

      for (const value of values) {
        expect(value).toBeGreaterThanOrEqual(lib.MIN_REFERENCE_DENSITY);
        expect(value).toBeLessThanOrEqual(lib.MAX_REFERENCE_DENSITY);
      }
    });

    it('covers exactly the foundation foods of the match table, all present in the seeds', () => {
      const seedIds = new Set(
        [...usdaFoundationFoods, ...commonFoundationFoods].map(
          (row) => (row as { external_id: string }).external_id
        )
      );
      const matched = matches.foundationFoods.map(
        (entry: { externalId: string }) => entry.externalId
      );

      expect(Object.keys(foundationFoodDensitiesData).sort()).toEqual([...matched].sort());
      for (const externalId of matched) {
        expect(seedIds.has(externalId)).toBe(true);
      }
    });
  });
});
