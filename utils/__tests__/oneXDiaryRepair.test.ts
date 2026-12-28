import { isOneXDiaryMicros, planOneXDiaryRepair } from '@/utils/oneXDiaryRepair';

describe('planOneXDiaryRepair', () => {
  it('turns 1.x totals into per 100 g', () => {
    const [micros] = planOneXDiaryRepair([
      { micros: { sugar: 20, saturatedFat: 9 }, grams: 300, carbs: 10, fat: 4 },
    ]);

    expect(micros?.sugar).toBeCloseTo(20 / 3, 10);
    expect(micros?.saturatedFat).toBeCloseTo(3, 10);
  });

  it('converts a small portion too when a larger entry proves the totals', () => {
    const [, small] = planOneXDiaryRepair([
      { micros: { sugar: 20, saturatedFat: 9 }, grams: 300, carbs: 10, fat: 4 },
      { micros: { sugar: 2 }, grams: 50, carbs: 10, fat: 0 },
    ]);

    expect(small?.sugar).toBeCloseTo(4, 10);
  });

  it('leaves data already per 100 g alone', () => {
    expect(
      planOneXDiaryRepair([
        { micros: { sugar: 8 }, grams: 50, carbs: 10, fat: 0 },
        { micros: { sugar: 5 }, grams: 300, carbs: 10, fat: 0 },
      ])
    ).toEqual([undefined, undefined]);
  });

  it('leaves an entry alone when it fits either way', () => {
    expect(planOneXDiaryRepair([{ micros: { sugar: 1 }, grams: 100, carbs: 10, fat: 0 }])).toEqual([
      undefined,
    ]);
  });

  it('treats polyunsaturatedFat as proof of totals and renames it', () => {
    expect(
      planOneXDiaryRepair([{ micros: { polyunsaturatedFat: 1 }, grams: 200, carbs: 0, fat: 5 }])
    ).toEqual([{ polyFat: 0.5 }]);
  });

  it('keeps the values of an entry whose converted values would not fit the macros', () => {
    expect(
      planOneXDiaryRepair([{ micros: { polyunsaturatedFat: 1 }, grams: 10, carbs: 0, fat: 0.5 }])
    ).toEqual([{ polyFat: 1 }]);
  });

  it('changes nothing when its own output is fed back in', () => {
    const entries = [
      { micros: { sugar: 20, saturatedFat: 9 }, grams: 300, carbs: 10, fat: 4 },
      { micros: { sugar: 2 }, grams: 50, carbs: 10, fat: 0 },
    ];
    const converted = planOneXDiaryRepair(entries);
    const fedBack = entries.map((entry, index) => ({
      ...entry,
      micros: converted[index] ?? entry.micros,
    }));

    expect(planOneXDiaryRepair(fedBack)).toEqual([undefined, undefined]);
  });
});

describe('isOneXDiaryMicros', () => {
  it('recognises micros made only of 1.x diary fields', () => {
    expect(isOneXDiaryMicros({ sugar: 1 })).toBe(true);
  });

  it('rejects micros that hold a field 1.x never stored in the diary', () => {
    expect(isOneXDiaryMicros({ sugar: 1, sodium: 1 })).toBe(false);
  });

  it('rejects empty micros', () => {
    expect(isOneXDiaryMicros({})).toBe(false);
  });
});
