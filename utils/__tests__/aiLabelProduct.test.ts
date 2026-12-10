import {
  type LabelReading,
  labelReadingToEstimate,
  macroEstimateToAiLabelProduct,
} from '../aiLabelProduct';
import { parsePlainNutrimentsNutritionPer100g } from '../externalFoodProduct';

const reviewed = (reading: LabelReading) =>
  parsePlainNutrimentsNutritionPer100g(
    macroEstimateToAiLabelProduct(labelReadingToEstimate(reading))
  );

describe('a label reading in the review', () => {
  it('adds the fiber to the net carbs of a label that leaves it out', () => {
    expect(
      reviewed({ name: 'Muesli', kcal: 184, protein: 5, carbs: 30, fat: 4, fiber: 4, grams: 50 })
    ).toMatchObject({ calories: 368, protein: 10, carbs: 68, fat: 8, fiber: 8 });
  });

  it('keeps the carbs of a label whose carbs already include fiber', () => {
    expect(
      reviewed({ name: 'Granola', kcal: 368, protein: 10, carbs: 68, fat: 8, fiber: 8, grams: 100 })
    ).toMatchObject({ calories: 368, carbs: 68, fiber: 8 });
  });

  it('reads an energy figure copied from a kilojoule-only label as kilojoules', () => {
    const result = reviewed({
      name: 'Muesli',
      kcal: 1540,
      protein: 10,
      carbs: 60,
      fat: 8,
      fiber: 8,
      grams: 100,
    });

    expect(result.calories).toBeCloseTo(1540 / 4.184, 5);
    expect(result.carbs).toBe(68);
  });

  it('converts kilojoules on a small serving too', () => {
    const result = reviewed({
      name: 'Cracker',
      kcal: 261,
      protein: 1.5,
      carbs: 10.5,
      fat: 1.5,
      fiber: 0.45,
      grams: 15,
    });

    expect(result.calories).toBeCloseTo(((261 / 15) * 100) / 4.184, 5);
  });

  it('leaves an energy figure that fits the macros neither way as it was read', () => {
    expect(
      reviewed({ name: 'Wine', kcal: 350, protein: 0.1, carbs: 2.6, fat: 0, fiber: 0, grams: 100 })
        .calories
    ).toBe(350);
  });

  it('leaves a figure too small to tell apart as it was read', () => {
    expect(
      reviewed({ name: 'Diet cola', kcal: 4, protein: 0, carbs: 0.2, fat: 0, fiber: 0, grams: 100 })
        .calories
    ).toBe(4);
  });

  it.each([
    ['a dry wine', 83, 2.6],
    ['a champagne', 76, 1.4],
    ['a vermouth', 150, 14],
  ])('keeps the kilocalories of %s, whose alcohol no macro explains', (name, kcal, carbs) => {
    expect(
      reviewed({ name, kcal, protein: 0.1, carbs, fat: 0, fiber: 0, grams: 100 }).calories
    ).toBe(kcal);
  });

  it('reads a reply without fiber as no fiber', () => {
    expect(
      reviewed({
        name: 'Muesli',
        kcal: 184,
        protein: 5,
        carbs: 30,
        fat: 4,
        grams: 50,
      } as unknown as LabelReading)
    ).toMatchObject({ carbs: 60, fiber: 0 });
  });
});

describe('the barcode of a label reading', () => {
  const cola = { name: 'Cola', kcal: 42, protein: 0, carbs: 10.6, fat: 0, fiber: 0, grams: 100 };
  const barcodeOf = (barcode: string | null | undefined) =>
    macroEstimateToAiLabelProduct({ ...cola, barcode: barcode as string }).code;

  it.each([
    ['an EAN-13', '3017620425035', '3017620425035'],
    ['an EAN-13 printed in groups', '3 017620 425035', '3017620425035'],
    ['a UPC-A', '036000291452', '036000291452'],
    ['an EAN-8', '96385074', '96385074'],
  ])('keeps %s', (_, read, kept) => {
    expect(barcodeOf(read)).toBe(kept);
  });

  it.each([
    ['none was read', undefined],
    ['the model answered null', null],
    ['the model answered nothing', ''],
    ['the model made one up', '1234567890123'],
    ['a digit was misread', '3017620425036'],
    ['it is all zeros', '0000000000000'],
    ['it is too short', '12345'],
    ['it is not digits', 'not visible'],
  ])('sets no code when %s', (_, read) => {
    expect(barcodeOf(read)).toBeUndefined();
  });
});

describe('a label reading that carries kilojoules', () => {
  const muesli = { name: 'Muesli', protein: 10, carbs: 60, fat: 8, fiber: 8, grams: 100 };

  it('converts the kilojoules it was asked for', () => {
    const result = reviewed({ ...muesli, kj: 1540 });

    expect(result.calories).toBeCloseTo(1540 / 4.184, 5);
    expect(result.carbs).toBe(68);
  });

  it('keeps a kilocalorie figure given when kilojoules were asked for', () => {
    const result = reviewed({ ...muesli, kj: 368 });

    expect(result.calories).toBeCloseTo(368, 5);
    expect(result.carbs).toBe(68);
  });

  it('never multiplies a kilocalorie figure', () => {
    expect(reviewed({ ...muesli, kcal: 368 / 4.184 }).calories).toBeCloseTo(368 / 4.184, 5);
  });

  it('leaves no kj key on the estimate', () => {
    expect(labelReadingToEstimate({ ...muesli, kj: 1540 })).not.toHaveProperty('kj');
  });
});
