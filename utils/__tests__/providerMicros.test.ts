import { offMicrosPer100g } from '@/utils/offNutriments';
import { usdaMicrosPer100g } from '@/utils/usdaMapper';

describe('usdaMicrosPer100g', () => {
  it('maps search rows to MicrosData fields in grams', () => {
    const micros = usdaMicrosPer100g([
      { nutrientId: 1087, nutrientNumber: '301', unitName: 'MG', value: 120 },
      { nutrientId: 1103, nutrientNumber: '317', unitName: 'UG', value: 30 },
      { nutrientId: 1258, nutrientNumber: '606', unitName: 'G', value: 0 },
      { nutrientId: 1008, nutrientNumber: '208', unitName: 'KCAL', value: 99 },
    ]);

    expect(Object.keys(micros).sort()).toEqual(['calcium', 'saturatedFat', 'selenium']);
    expect(micros.calcium).toBeCloseTo(0.12, 9);
    expect(micros.selenium).toBeCloseTo(0.00003, 12);
    expect(micros.saturatedFat).toBe(0);
  });

  it('maps detail rows by their nested nutrient number', () => {
    const micros = usdaMicrosPer100g([
      { nutrient: { number: '401', unitName: 'mg' }, amount: 50 },
      { nutrient: { id: 1089, number: '303', unitName: 'mg' }, amount: 2 },
    ]);

    expect(micros.vitaminC).toBeCloseTo(0.05, 9);
    expect(micros.iron).toBeCloseTo(0.002, 9);
  });

  it('prefers the unit the row states and falls back to the usual one', () => {
    expect(usdaMicrosPer100g([{ number: 301, unitName: 'g', amount: 1 }]).calcium).toBe(1);
    expect(usdaMicrosPer100g([{ nutrientNumber: '301', value: 1000 }]).calcium).toBe(1);
    expect(usdaMicrosPer100g([{ nutrientNumber: '301', unitName: 'IU', value: 1 }])).toEqual({});
  });

  it('takes vitamin D in micrograms, else converts IU', () => {
    const inIu = { nutrientId: 1110, nutrientNumber: '324', unitName: 'IU', value: 400 };
    const inMicrograms = { nutrientId: 1114, nutrientNumber: '328', unitName: 'UG', value: 5 };

    expect(usdaMicrosPer100g([inIu]).vitaminD).toBeCloseTo(0.00001, 12);
    expect(usdaMicrosPer100g([inIu, inMicrograms]).vitaminD).toBeCloseTo(0.000005, 12);
  });

  it('skips vitamin A that is only given in IU', () => {
    expect(
      usdaMicrosPer100g([{ nutrientId: 1104, nutrientNumber: '318', unitName: 'IU', value: 500 }])
    ).toEqual({});
  });

  it('maps FDC 4-digit nutrient codes and Branded unitName conversions in one pass', () => {
    const micros = usdaMicrosPer100g([
      { nutrientNumber: '2000', unitName: 'G', value: 12 },
      { nutrientNumber: '1258', unitName: 'G', value: 3.5 },
      { nutrientNumber: '1093', unitName: 'G', value: 0.4 },
      { nutrientNumber: '1018', unitName: 'G', value: 2 },
      { nutrientNumber: '1092', value: 350 },
      { nutrientNumber: '1090', unitName: 'MG', value: 40 },
      { nutrientNumber: '1095', unitName: 'MG', value: 1.5 },
      { nutrientId: 1087, unitName: 'MG', value: 100 },
      { nutrientNumber: '1110', unitName: 'IU', value: 200 },
    ]);

    expect(micros.sugar).toBe(12);
    expect(micros.saturatedFat).toBe(3.5);
    expect(micros.sodium).toBeCloseTo(0.4, 9);
    expect(micros.alcohol).toBe(2);
    expect(micros.potassium).toBeCloseTo(0.35, 9);
    expect(micros.magnesium).toBeCloseTo(0.04, 9);
    expect(micros.zinc).toBeCloseTo(0.0015, 9);
    expect(micros.calcium).toBeCloseTo(0.1, 9);
    expect(micros.vitaminD).toBeCloseTo(0.000005, 12);
  });

  it('ignores rows without an amount, negative amounts, and input that is not a list', () => {
    expect(usdaMicrosPer100g([{ nutrientNumber: '301' }])).toEqual({});
    expect(usdaMicrosPer100g([{ nutrientNumber: '301', value: -10 }])).toEqual({});
    expect(usdaMicrosPer100g([{ nutrientNumber: '324', value: -400 }])).toEqual({});
    expect(usdaMicrosPer100g(undefined)).toEqual({});
  });
});

describe('offMicrosPer100g', () => {
  it('maps _100g gram values to MicrosData fields and keeps zeros', () => {
    expect(
      offMicrosPer100g({
        'vitamin-c_100g': 0.012,
        'vitamin-b1_100g': 0.001,
        'vitamin-b2_100g': 0.002,
        'vitamin-pp_100g': 0.003,
        'vitamin-b9_100g': 0.004,
        'pantothenic-acid_100g': 0.005,
        'polyunsaturated-fat_100g': 2,
        'trans-fat_100g': 0,
        calcium_100g: '0.12',
        proteins_100g: 10,
        iron: 5,
      })
    ).toEqual({
      vitaminC: 0.012,
      thiamin: 0.001,
      riboflavin: 0.002,
      niacin: 0.003,
      folate: 0.004,
      pantothenicAcid: 0.005,
      polyFat: 2,
      transFat: 0,
      calcium: 0.12,
    });
  });

  it('takes alcohol only when its unit is grams', () => {
    expect(offMicrosPer100g({ alcohol_100g: 5, alcohol_unit: '% vol' })).toEqual({});
    expect(offMicrosPer100g({ alcohol_100g: 5 })).toEqual({});
    expect(offMicrosPer100g({ alcohol_100g: 5, alcohol_unit: 'g' })).toEqual({ alcohol: 5 });
  });

  it('reads vitamins and minerals from V3 aggregated_set and nutriments_estimated products', () => {
    expect(
      offMicrosPer100g({
        nutrition: {
          aggregated_set: {
            calcium: { value: 0.12 },
            'vitamin-d': { value_per_100g: 0.00001 },
            alcohol: { value: 5, unit: '% vol' },
          },
        },
      })
    ).toEqual({
      calcium: 0.12,
      vitaminD: 0.00001,
    });

    expect(
      offMicrosPer100g({
        nutriments_estimated: {
          iron_100g: 0.004,
          'vitamin-c_100g': 0.02,
          calcium_100g: -0.1,
        },
      })
    ).toEqual({
      iron: 0.004,
      vitaminC: 0.02,
    });
  });

  it('returns nothing without nutriments', () => {
    expect(offMicrosPer100g(undefined)).toEqual({});
  });
});

describe('usdaMicrosPer100g nutrient priority', () => {
  it('reads each nutrient from its first listed number, falling back in order', () => {
    expect(usdaMicrosPer100g([{ nutrientNumber: '432', unitName: 'UG', value: 7 }]).folate).toBe(
      0.000007
    );
    expect(
      usdaMicrosPer100g([
        { nutrientNumber: '432', unitName: 'UG', value: 7 },
        { nutrientNumber: '417', unitName: 'UG', value: 3 },
      ]).folate
    ).toBeCloseTo(0.000003, 12);
    expect(usdaMicrosPer100g([{ nutrientNumber: '269', unitName: 'G', value: 2 }]).sugar).toBe(2);
  });
});

describe('usdaMicrosPer100g folate total', () => {
  it('reads a stated total folate as folate, not the natural part', () => {
    expect(
      usdaMicrosPer100g([
        { nutrientNumber: '432', unitName: 'UG', value: 7 },
        { nutrientNumber: '417', unitName: 'UG', value: 10 },
      ]).folate
    ).toBeCloseTo(0.00001, 12);
  });

  it('adds folic acid to natural folate when no total is stated', () => {
    const micros = usdaMicrosPer100g([
      { nutrientNumber: '432', unitName: 'UG', value: 7 },
      { nutrientNumber: '431', unitName: 'UG', value: 2 },
    ]);

    expect(micros.folate).toBeCloseTo(0.000009, 12);
    expect(micros.folicAcid).toBeCloseTo(0.000002, 12);
  });

  it('leaves folate unset when only folic acid is stated', () => {
    const micros = usdaMicrosPer100g([{ nutrientNumber: '431', unitName: 'UG', value: 2 }]);

    expect(micros.folate).toBeUndefined();
    expect(micros.folicAcid).toBeCloseTo(0.000002, 12);
  });
});

describe('usdaMicrosPer100g upper limits', () => {
  it('omits a value above the largest amount any food can hold', () => {
    const micros = usdaMicrosPer100g([{ nutrientNumber: '269', unitName: 'G', value: 200 }]);

    expect(micros).not.toHaveProperty('sugar');
  });
});
