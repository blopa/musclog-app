import { type LabelReply, labelEstimateToProduct, labelReplyToEstimate } from '../aiLabelProduct';
import { parsePlainNutrimentsNutritionPer100g } from '../externalFoodProduct';

const reading = (
  reply: Record<string, unknown>,
  energyUnit: '' | 'kcal' | 'kj' = '',
  labelText = ''
) => labelEstimateToProduct(labelReplyToEstimate(reply as LabelReply, energyUnit, labelText));

const reviewed = (reply: Record<string, unknown>) =>
  parsePlainNutrimentsNutritionPer100g(reading(reply));

describe('a label reading in the review', () => {
  it('adds the fiber to the net carbs of a label that leaves it out', () => {
    expect(
      reviewed({
        name: 'Muesli',
        energyText: '184 kcal',
        protein: 5,
        carbs: 30,
        fat: 4,
        fiber: 4,
        grams: 50,
      })
    ).toMatchObject({ calories: 368, protein: 10, carbs: 68, fat: 8, fiber: 8 });
  });

  it('keeps the carbs of a label whose carbs already include fiber', () => {
    expect(
      reviewed({
        name: 'Granola',
        energyText: '368 kcal',
        protein: 10,
        carbs: 68,
        fat: 8,
        fiber: 8,
        grams: 100,
      })
    ).toMatchObject({ calories: 368, carbs: 68, fiber: 8 });
  });

  it('reads a reply without fiber as no fiber', () => {
    expect(
      reviewed({ name: 'Muesli', energyText: '184 kcal', protein: 5, carbs: 30, fat: 4, grams: 50 })
    ).toMatchObject({ carbs: 60, fiber: 0 });
  });

  it('keeps the kilocalories of a wine as printed', () => {
    expect(
      reviewed({
        name: 'Dry wine',
        energyText: '83 kcal',
        protein: 0.1,
        carbs: 2.6,
        fat: 0,
        fiber: 0,
        grams: 100,
      })
    ).toMatchObject({ calories: 83 });
  });
});

describe('the energy of a label reading', () => {
  const muesli = { name: 'Muesli', protein: 10, carbs: 60, fat: 8, fiber: 8, grams: 100 };

  it('converts a kilojoule figure to kilocalories', () => {
    const result = reviewed({ ...muesli, energyText: '1540 kJ' });

    expect(result.calories).toBeCloseTo(1540 / 4.184, 5);
    expect(result.carbs).toBe(68);
  });

  it('reads the kilocalorie figure of a label printed in both units when no unit is asked for', () => {
    expect(reviewed({ ...muesli, energyText: '1540 kJ / 368 kcal' }).calories).toBeCloseTo(368, 5);
  });

  it('reads the kilojoule figure of a label printed in both units when kilojoules are asked for', () => {
    expect(
      reading({ ...muesli, energyText: '1540 kJ / 368 kcal' }, 'kj').nutriments['energy-kcal_100g']
    ).toBeCloseTo(1540 / 4.184, 5);
  });

  it('keeps a kilocalorie figure given when kilojoules were asked for', () => {
    expect(reviewed({ ...muesli, energyText: '368 kcal' }).calories).toBeCloseTo(368, 5);
  });

  it('reads a bare number as kilocalories', () => {
    expect(reviewed({ ...muesli, energyText: 368 }).calories).toBe(368);
  });

  it('reads no energy text as zero kilocalories when there is no label text', () => {
    expect(reviewed({ ...muesli }).calories).toBe(0);
  });

  it('leaves no energyText key on the estimate', () => {
    expect(
      labelReplyToEstimate({ ...muesli, energyText: '1540 kJ' } as LabelReply, 'kj', '')
    ).not.toHaveProperty('energyText');
  });
});

describe('the product of a label reading', () => {
  it('has the ai source', () => {
    expect(reading({ name: 'Cola', energyText: '42 kcal', carbs: 10.6, grams: 100 }).source).toBe(
      'ai'
    );
  });

  it('treats a serving of zero grams as 100 grams', () => {
    const product = reading({ name: 'Cola', energyText: '42 kcal', carbs: 10.6, grams: 0 });

    expect(product.serving_size).toBe(100);
    expect(product.nutriments['energy-kcal_100g']).toBe(42);
  });

  it('treats a missing serving as 100 grams with every nutriment finite', () => {
    const product = reading({ name: 'Cola', energyText: '42 kcal', carbs: 10.6 });

    expect(product.serving_size).toBe(100);
    for (const value of Object.values(product.nutriments)) {
      expect(Number.isFinite(value)).toBe(true);
    }
  });
});

describe('the barcode of a label reading', () => {
  const cola = {
    name: 'Cola',
    energyText: '42 kcal',
    protein: 0,
    carbs: 10.6,
    fat: 0,
    fiber: 0,
    grams: 100,
  };
  const barcodeOf = (barcode: string | null | undefined) => reading({ ...cola, barcode }).code;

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

describe('the smaller nutrients of a label', () => {
  const label = {
    name: 'Biscuits',
    energyText: '240 kcal',
    protein: 3,
    carbs: 32,
    fat: 11,
    fiber: 1,
    grams: 50,
  };

  it('saves the printed ones per 100 g, with sodium worked out from salt', () => {
    expect(reviewed({ ...label, saturatedFat: 5, sugar: 12, salt: 0.5 })).toMatchObject({
      saturatedFat: 10,
      sugar: 24,
      sodium: 0.4,
    });
  });

  it('prefers a printed sodium figure over salt', () => {
    expect(reading({ ...label, salt: 5, sodiumMg: 200 }).nutriments.sodium_100g).toBeCloseTo(0.4);
  });

  it('keeps a printed zero and leaves out what was not printed', () => {
    const { nutriments } = reading({ ...label, sugar: 0, saturatedFat: null, salt: null });

    expect(nutriments.sugars_100g).toBe(0);
    expect(nutriments).not.toHaveProperty('saturated-fat_100g');
    expect(nutriments).not.toHaveProperty('sodium_100g');
  });

  it('does not save more saturated fat than fat', () => {
    expect(reading({ ...label, saturatedFat: 40 }).nutriments).not.toHaveProperty(
      'saturated-fat_100g'
    );
  });
});
