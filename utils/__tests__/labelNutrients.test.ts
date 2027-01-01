import { type LabelText, readPrintedLabel } from '../labelNutrients';

const label = (...lines: string[]): LabelText => ({ text: lines.join('\n'), rows: '' });
const misread = { kcal: 0, fat: 999, carbs: 999, protein: 999, fiber: 999, grams: 1 };
const read = (printed: LabelText, model = misread) => readPrintedLabel(printed, '', model);
const macrosOf = ({ kcal, fat, carbs, protein, grams }: ReturnType<typeof read>) => ({
  kcal,
  fat,
  carbs,
  protein,
  grams,
});
const bar = { kcal: 344, fat: 12, carbs: 50, protein: 8, grams: 100 };

describe('readPrintedLabel', () => {
  it.each([
    [
      'English',
      label(
        'Per 100 g',
        'Energy 1439 kJ / 344 kcal',
        'Fat 12 g',
        'of which saturates 3.1 g',
        'Carbohydrate 50 g',
        'of which sugars 9 g',
        'Protein 8 g',
        'Salt 0.5 g'
      ),
    ],
    [
      'Spanish',
      label(
        'Por 100 g',
        'Valor energético (kJ/kcal) 1439/344',
        'Grasas (g) 12',
        'de las cuales saturadas (g) 3,1',
        'Hidratos de carbono (g) 50',
        'de los cuales azúcares (g) 9',
        'Proteínas (g) 8',
        'Sal (g) 0,5'
      ),
    ],
    [
      'Dutch and French',
      label(
        'Per/Pour 100 g',
        'Energie/Énergie 1439 kJ (344 kcal)',
        'Vetten/Matières grasses 12 g',
        'waarvan verzadigde vetzuren/dont acides gras saturés 3,1 g',
        'Koolhydraten/Glucides 50 g',
        'waarvan suikers/dont sucres 9 g',
        'Eiwitten/Protéines 8 g',
        'Zout/Sel 0,5 g'
      ),
    ],
    [
      'Portuguese',
      label(
        'Por 100 g',
        'Valor energético 344 kcal = 1439 kJ',
        'Carboidratos 50 g',
        'Açúcares totais 9 g',
        'Açúcares adicionados 4 g',
        'Proteínas 8 g',
        'Gorduras totais 12 g',
        'Gorduras saturadas 3,1 g',
        'Sódio 200 mg'
      ),
    ],
    [
      'Russian',
      label(
        'Пищевая ценность 100 г: белков 8 г, жиров',
        '- 12 г, в том числе насыщенных 3,1 г, углеводов 50 г, в том числе сахаров 9 г, соль 0,5 г.',
        'Энергетическая ценность: 1439 кДж/344 ккал'
      ),
    ],
    [
      'German',
      label(
        'je 100 g',
        'Brennwert 1439 kJ / 344 kcal',
        'Fett 12 g',
        'davon gesättigte Fettsäuren 3,1 g',
        'Kohlenhydrate 50 g',
        'davon Zucker 9 g',
        'Eiweiß 8 g',
        'Salz 0,5 g'
      ),
    ],
    [
      'Italian',
      label(
        'per 100 g',
        'Energia 1439 kJ 344 kcal',
        'Grassi 12 g di cui acidi grassi saturi 3,1 g',
        'Carboidrati 50 g di cui zuccheri 9 g',
        'Proteine 8 g',
        'Sale 0,5 g'
      ),
    ],
    [
      'Polish',
      label(
        'w 100 g',
        'Wartość energetyczna 1439 kJ/344 kcal',
        'Tłuszcz 12 g',
        'w tym kwasy tłuszczowe nasycone 3,1 g',
        'Węglowodany 50 g',
        'w tym cukry 9 g',
        'Białko 8 g',
        'Sól 0,5 g'
      ),
    ],
    [
      'Turkish',
      label(
        '100 g için',
        'Enerji (kcal/kJ) 344/1439',
        'Yağ (g) 12',
        'Doymuş yağ (g) 3,1',
        'Karbonhidrat (g) 50',
        'Şekerler (g) 9',
        'Protein (g) 8',
        'Tuz (g) 0,5'
      ),
    ],
  ])('reads a %s label whatever the model read', (_language, printed) => {
    const result = read(printed);

    expect(macrosOf(result)).toEqual(bar);
    expect(result.saturatedFat).toBe(3.1);
    expect(result.sugar).toBe(9);
    expect(result.sodiumMg).toBeCloseTo(200);
  });

  it('leaves added sugar, trans fat and daily values out', () => {
    const result = read(
      label(
        'Serving size 1 bar (80g)',
        'Calories 340',
        'Total Fat 12g 15%',
        'Saturated Fat 3g 15%',
        'Trans Fat 0.5g',
        'Cholesterol 30mg 10%',
        'Sodium 1,200mg 52%',
        'Total Carbohydrate 50g 18%',
        'Dietary Fiber 4g 14%',
        'Total Sugars 9g',
        'Includes 7g Added Sugars 14%',
        'Protein 8g'
      )
    );

    expect(result).toEqual({
      kcal: 340,
      fat: 12,
      carbs: 50,
      protein: 8,
      fiber: 4,
      grams: 80,
      saturatedFat: 3,
      sugar: 9,
      sodiumMg: 1200,
    });
  });

  it('takes the 100 g column when the model read the serving', () => {
    const printed = label(
      'per 100 g per 30 g',
      'Energy 1439 kJ/344 kcal 432 kJ/103 kcal',
      'Fat 12 g 3,6 g',
      'saturates 4 g 1,2 g',
      'Carbohydrate 50 g 15 g',
      'Protein 8 g 2,4 g'
    );
    const serving = { kcal: 103, fat: 3.6, carbs: 15, protein: 2.4, fiber: 0, grams: 30 };

    expect(read(printed, serving)).toMatchObject({ ...bar, saturatedFat: 4 });
  });

  it('knows which column is the serving when the serving comes first', () => {
    const printed = label(
      'per 30 g per 100 g',
      'Energy 103 kcal 344 kcal',
      'Fat 3,6 g 12 g',
      'Carbohydrate 15 g 50 g',
      'Protein 2,4 g 8 g'
    );

    expect(macrosOf(read(printed))).toEqual(bar);
  });

  it('gives the energy in the unit the person picked', () => {
    const printed = label(
      'per 100 g',
      'Energy 1430 kJ/344 kcal',
      'Fat 12 g',
      'Carbohydrate 50 g',
      'Protein 8 g'
    );

    expect(readPrintedLabel(printed, 'kcal', misread).kcal).toBe(344);
    expect(readPrintedLabel(printed, 'kj', misread).kcal).toBeCloseTo(341.8, 1);
  });

  describe('with letters the camera misread', () => {
    it('reads a g that came out as a 9', () => {
      const printed = label(
        'per 100 g',
        'Energy 344 kcal',
        'Fat 12 g',
        'saturates 3,19',
        'Carbohydrate 509',
        'sugars 9 g',
        'Protein 8,09',
        'Salt Og'
      );

      expect(read(printed)).toMatchObject({ ...bar, saturatedFat: 3.1, sugar: 9, sodiumMg: 0 });
    });

    it('reads every g as a 9 when every number ends in one', () => {
      const printed = label(
        '100 g 30g',
        '249 kcal 75 kcal',
        'Grasas 259 7,49',
        'Hidratos de carbono 2,99 0,99',
        'Proteínas 3,79 1,19'
      );

      expect(read(printed)).toMatchObject({ kcal: 249, fat: 25, carbs: 2.9, protein: 3.7 });
    });

    it('keeps a g read as a 9 when another line naming the nutrient has its unit', () => {
      const printed = label(
        'per 100 g',
        '370 kcal',
        'Fat 21g',
        'Carbohydrate Koolhydraten 8,99',
        'Hidratos de carbono 0.4g',
        'Of which sugars',
        'Fibre 29,9g',
        'Protein 19.4g'
      );

      expect(readPrintedLabel(printed, '')).toMatchObject({
        kcal: 370,
        fat: 21,
        carbs: 8.9,
        protein: 19.4,
        fiber: 29.9,
      });
    });

    it('takes the line with its unit over a whole number that ends in 9', () => {
      const printed = label(
        'per 100 g',
        '344 kcal',
        'Carbohydrate page 19',
        'Fat 12 g',
        'Hidratos de carbono 50 g',
        'Protein 8 g'
      );

      expect(macrosOf(readPrintedLabel(printed, ''))).toEqual(bar);
    });

    it('keeps a real 9 on a label without units beside the numbers', () => {
      const printed = label('100 g', 'kcal 385', 'Fett 9,9', 'Kohlenhydrate 59', 'Eiweiß 15');

      expect(read(printed)).toMatchObject({ fat: 9.9, carbs: 59, protein: 15 });
    });

    it('puts back the decimal comma after a leading zero', () => {
      const printed = label(
        'per 100 g',
        '344 kcal',
        'Fat 12 g',
        'saturates 029',
        'Carbohydrate 50 g',
        'Protein 8 g',
        'Salt 05g'
      );

      expect(read(printed)).toMatchObject({ ...bar, saturatedFat: 0.2, sodiumMg: 200 });
    });

    it('reads a g printed apart from its number as a 9 when it happens more than once', () => {
      const printed = label(
        'per 100 g',
        'energy 33 kcal',
        'fat 0,4 g',
        'carbohydrate 5,0 9',
        'sugars 3,9 g',
        'fibre 1,5 9',
        'protein 1,79'
      );

      expect(read(printed)).toMatchObject({
        fat: 0.4,
        carbs: 5,
        protein: 1.7,
        fiber: 1.5,
        sugar: 3.9,
      });
    });

    it('keeps a single 9 standing alone as a number', () => {
      const printed = label(
        'per 100 g',
        '421 kcal',
        'Fat 27,9 7,8 11',
        'saturates 16,6 4,6 23',
        'Carbohydrate 34,0 9,5 4',
        'sugars 29,5 8,3 9',
        'Protein 7,9 2,2 4'
      );

      expect(read(printed).sugar).toBe(29.5);
    });

    it('joins a nutrient name broken by a hyphen', () => {
      const printed = label(
        'per 100 g',
        '344 kcal',
        'Fat 12 g',
        'Carbohy-',
        'drate 50 g',
        'Protein 8 g'
      );

      expect(macrosOf(read(printed))).toEqual(bar);
    });

    it('skips a column of units', () => {
      const printed = label(
        '100 g 15 g',
        'kcal 539 80',
        'Fett g 30,9 4,6',
        'Fettsäuren gesättigte 9 10,6 1,6',
        'Kohlenhydrate g 57,5 8,6',
        'davon Zucker 9 56,3 8,4',
        'Eiweiß 9 6,3 0,9',
        'Salz g 0,107 0,016'
      );

      expect(read(printed)).toMatchObject({
        fat: 30.9,
        carbs: 57.5,
        protein: 6.3,
        sugar: 56.3,
        grams: 100,
      });
    });
  });

  it('prefers the rows rebuilt from the photo to the order the text arrived in', () => {
    const rows = ['per 100 g', '344 kcal', 'Fat 12 g', 'Carbohydrate 50 g', 'Protein 8 g'].join(
      '\n'
    );
    const text = ['per 100 g', 'Fat', 'Carbohydrate 12 g', 'Protein 50 g', '8 g', '344 kcal'].join(
      '\n'
    );

    expect(macrosOf(readPrintedLabel({ text, rows }, '', misread))).toEqual(bar);
  });

  it('fills one macro the label text lost with the model answer when the sum fits', () => {
    const printed = label('per 100 g', '344 kcal', 'Fat 12 g', 'Carbohydrate 50 g', 'Prtn 8 g');

    expect(macrosOf(read(printed, { ...misread, protein: 8 }))).toEqual(bar);
    expect(read(printed).fat).toBeUndefined();
  });

  describe('when the macros do not add up to a printed energy', () => {
    const printed = label(
      'per 100 g',
      '344 kcal',
      'Fat 12 g',
      'saturates 4 g',
      'Carbohydrate 80 g',
      'sugars 9 g',
      'Protein 8 g'
    );

    it('corrects only the weight', () => {
      expect(read(printed)).toEqual({ grams: 100 });
    });

    it('keeps the other nutrients of the column the model read too', () => {
      expect(read(printed, { ...misread, kcal: 344, fat: 12, carbs: 80, protein: 8 })).toEqual({
        grams: 100,
        saturatedFat: 4,
        sugar: 9,
      });
    });

    it('takes the serving weight when the model read the serving', () => {
      const both = label('per 100 g per 30 g', 'Energy 344 kcal 103 kcal', 'Fat 12 g 3,6 g');

      expect(read(both, { ...misread, kcal: 103, fat: 3.6 }).grams).toBe(30);
    });

    it('keeps the weight the model read when no energy is readable and the label prints it', () => {
      const noEnergy = label('per 100 g per 30 g', 'Fat 12 g 3,6 g', 'net weight 250 g');

      expect(read(noEnergy, { ...misread, grams: 30 }).grams).toBe(30);
      expect(read(noEnergy, { ...misread, grams: 7 }).grams).toBe(100);
    });
  });

  describe('when a figure cannot fit in the weight of its column', () => {
    const popcorn = label(
      'per 100 g per 20 g',
      'Energy 1968kJ 394kJ',
      '468kcal 94kcal',
      'Fat 22,6g 4.5g',
      'Carbohydrates 57.0g 11,4g',
      'Fibre 899 189',
      'Protein 579 11g'
    );

    it('keeps the macros the model read instead of one heavier than the food', () => {
      const model = { kcal: 468, fat: 22.6, carbs: 57, protein: 5.7, fiber: 8.9, grams: 100 };

      expect(read(popcorn, model).protein).toBe(5.7);
      expect(read(popcorn, model).fiber).toBeUndefined();
    });

    it('gives no macros when only the impossible one is printed', () => {
      expect(read(popcorn).protein).toBeUndefined();
    });
  });

  it('counts sugar alcohols at their lower energy', () => {
    const lines = [
      'je 100 g',
      'Brennwert 352 kcal',
      'Fett 12 g',
      'Kohlenhydrate 36 g',
      'davon Zucker 2 g',
      'davon mehrwertige Alkohole 20 g',
      'Eiweiß 33 g',
    ];

    expect(read(label(...lines))).toMatchObject({ fat: 12, carbs: 36, protein: 33, sugar: 2 });
    expect(read(label(...lines.filter((line) => !line.includes('Alkohole')))).fat).toBeUndefined();
  });

  it('says a label has no fiber only when it does not name it', () => {
    const lines = ['per 100 g', '344 kcal', 'Fat 12 g', 'Carbohydrate 50 g', 'Protein 8 g'];

    expect(read(label(...lines)).fiber).toBe(0);
    expect(read(label(...lines, 'Fibre')).fiber).toBeUndefined();
  });

  it('keeps neither of two different values for one nutrient', () => {
    const printed = label(
      'per 100 g',
      '344 kcal',
      'Fat 12 g',
      'saturates 4 g',
      'Carbohydrate 50 g',
      'Protein 8 g',
      'Salt 0.5 g',
      'Fat 12 g Salt 0.9 g'
    );

    expect(read(printed)).toMatchObject({ ...bar, saturatedFat: 4 });
  });

  it('reads an amount that wrapped under a line naming three nutrients', () => {
    const printed = label(
      'je 100 g: Brennwert 1439 kJ / 344',
      'kcal, Fett 12 g, davon gesättigte Fettsäuren 3,1 g.',
      'Kohlenhydrate 50 g. davon Zucker 9g, Ballaststoffe',
      '2 g, Eiweiß 8 g, Salz 0,5 g.'
    );

    expect(read(printed)).toMatchObject({ ...bar, fiber: 2 });
  });

  it('gives no name the whole row under a line that only lists names', () => {
    const printed = label('per 100 g', '344 kcal', 'Fat Carbohydrate Protein', '12 g 50 g 8 g');

    expect(read(printed).protein).toBeUndefined();
  });

  it('does not take stray zeros as the values of a label that prints an energy', () => {
    const printed = label(
      'per 100 g',
      'Energy kJ/kcal 2165/521 756/182 0',
      'Fat 0 37,5 13,1',
      'Carbohydrate 0 38,2 13,4',
      'Protein 0 6,7 2,3'
    );

    expect(read(printed)).toMatchObject({ kcal: 521, fat: 37.5, carbs: 38.2, protein: 6.7 });
  });

  it('reads a label whose every value is zero', () => {
    const printed = label(
      'per 100 ml',
      'Energy 0 kJ / 0 kcal',
      'Fat 0 g',
      'Carbohydrate 0 g',
      'Protein 0 g'
    );

    expect(read(printed)).toMatchObject({ kcal: 0, fat: 0, carbs: 0, protein: 0 });
  });

  it('marks a label that gives servings and no readable serving weight as per serving', () => {
    const printed = label(
      'Nutrition Facts',
      'Serving Size 3/4 cup (1709)',
      'Calories 90',
      'Total Fat 0g',
      'Total Carbohydrate 5g',
      'Protein 18g'
    );

    expect(read(printed)).toMatchObject({ kcal: 90, protein: 18, isPerServing: true });
  });

  it('takes a serving weight it can read as the weight of the column', () => {
    const printed = label(
      'Nutrition Facts',
      'Serving Size 1 bar (40g)',
      'Calories 190',
      'Total Fat 7g',
      'Total Carbohydrate 22g',
      'Protein 10g'
    );
    const result = read(printed);

    expect(result).toMatchObject({ grams: 40 });
    expect(result.isPerServing).toBeUndefined();
  });

  it('marks a portion column as per serving when the 100 g column does not add up', () => {
    const printed = label(
      'per 100 g per porzione',
      'Energia kJ/kcal 1817/434 488/117',
      'Grassi 224 6,0',
      'Carboidrati 47,0 12,7',
      'Proteine 94 2,5'
    );

    expect(read(printed)).toMatchObject({ kcal: 117, fat: 6, isPerServing: true });
  });

  it('trusts the first of two columns as 100 g when no portion weight can be read', () => {
    const printed = label(
      'per 100 g per portion',
      'Energy kJ/kcal 1817/434 488/117',
      'Fat 22,4 6,0',
      'Carbohydrate 47,0 12,7',
      'Protein 9,4 2,5'
    );
    const result = read(printed);

    expect(result).toMatchObject({ kcal: 434, grams: 100 });
    expect(result.isPerServing).toBeUndefined();
  });

  it('takes a label that names no amount and no serving as 100 g', () => {
    const printed = label('Energy 344 kcal', 'Fat 12 g', 'Carbohydrate 50 g', 'Protein 8 g');
    const result = read(printed);

    expect(result).toMatchObject({ grams: 100 });
    expect(result.isPerServing).toBeUndefined();
  });

  it('returns nothing when there is no text', () => {
    expect(read({ text: '', rows: '' })).toEqual({});
  });

  it('returns nothing without a model when the figures do not add up', () => {
    const printed = label('Energy 900 kcal', 'Fat 12 g', 'Carbohydrate 50 g', 'Protein 8 g');

    expect(readPrintedLabel(printed, '')).toEqual({});
  });
});
