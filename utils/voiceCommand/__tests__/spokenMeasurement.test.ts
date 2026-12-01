import {
  readSpokenMeasurementEntries,
  readSpokenMeasurements,
} from '@/utils/voiceCommand/spokenMeasurement';

const IN = 2.54;

describe('readSpokenMeasurements', () => {
  it('reads every part said next to a number', () => {
    expect(readSpokenMeasurements('chest 102, waist 84')).toEqual([
      { type: 'chest', value: 102, unit: null },
      { type: 'waist', value: 84, unit: null },
    ]);
  });

  it('reads parts with their own units', () => {
    expect(readSpokenMeasurements('my waist is 84 centimeters and my hips are 38 inches')).toEqual([
      { type: 'waist', value: 84, unit: 'cm' },
      { type: 'hips', value: 38, unit: 'in' },
    ]);
  });

  it('reads a number said before its part', () => {
    expect(readSpokenMeasurements('32 inches around my waist')).toEqual([
      { type: 'waist', value: 32, unit: 'in' },
    ]);
  });

  it('reads the inch mark and a unit glued to the number', () => {
    expect(readSpokenMeasurements('waist 32" hips 98cm')).toEqual([
      { type: 'waist', value: 32, unit: 'in' },
      { type: 'hips', value: 98, unit: 'cm' },
    ]);
  });

  it.each([
    ['my belly is 90', 'waist'],
    ['my stomach is 90', 'waist'],
    ['my tummy is 90', 'waist'],
    ['my gut is 90', 'waist'],
    ['my biceps are 38', 'arms'],
    ['upper arm 38', 'arms'],
    ['my butt is 100', 'hips'],
    ['my glutes are 100', 'hips'],
    ['my legs are 60', 'thighs'],
    ['my quads are 60', 'thighs'],
    ['my calf is 38', 'calves'],
  ])('maps the everyday word in %s to %s', (sentence, part) => {
    expect(readSpokenMeasurements(sentence).map((entry) => entry.type)).toEqual([part]);
  });

  it.each([
    ['Taille 84 Zentimeter', 'waist', 84, 'cm'],
    ['Bauchumfang 90', 'waist', 90, null],
    ['Brust 102 cm', 'chest', 102, 'cm'],
    ['Oberschenkel 60 Zoll', 'thighs', 60, 'in'],
    ['mi cintura mide 84 centímetros', 'waist', 84, 'cm'],
    ['mi pecho 102', 'chest', 102, null],
    ['cadera 98 pulgadas', 'hips', 98, 'in'],
    ['tour de taille 84 centimètres', 'waist', 84, 'cm'],
    ['mes cuisses font 60 cm', 'thighs', 60, 'cm'],
    ['tour de poitrine 100 pouces', 'chest', 100, 'in'],
    ['vita 84 centimetri', 'waist', 84, 'cm'],
    ['la pancia 90', 'waist', 90, null],
    ['petto 102 pollici', 'chest', 102, 'in'],
    ['mijn taille is 84 centimeter', 'waist', 84, 'cm'],
    ['mijn buik 90', 'waist', 90, null],
    ['biceps 38 duim', 'arms', 38, 'in'],
    ['talia 84 centymetry', 'waist', 84, 'cm'],
    ['biodra 98 cali', 'hips', 98, 'in'],
    ['klatka piersiowa 102', 'chest', 102, null],
    ['cintura 84 centímetros', 'waist', 84, 'cm'],
    ['peito 102', 'chest', 102, null],
    ['quadril 38 polegadas', 'hips', 38, 'in'],
    ['талия 84 сантиметра', 'waist', 84, 'cm'],
    ['грудь 102 см', 'chest', 102, 'cm'],
    ['обхват бедер 98', 'hips', 98, null],
    ['бицепс 38 дюймов', 'arms', 38, 'in'],
    ['bel 84 santimetre', 'waist', 84, 'cm'],
    ['karın 90', 'waist', 90, null],
    ['göğüs 102', 'chest', 102, null],
    ['kalça 38 inç', 'hips', 38, 'in'],
    ['omuz 120', 'shoulders', 120, null],
    ['boyun 38', 'neck', 38, null],
    ['łydka 38', 'calves', 38, null],
  ])('reads the words and units of %s', (sentence, type, value, unit) => {
    expect(readSpokenMeasurements(sentence)).toEqual([{ type, value, unit }]);
  });

  it('reads a spoken decimal', () => {
    expect(readSpokenMeasurements('waist eighty four point five centimeters')).toEqual([
      { type: 'waist', value: 84.5, unit: 'cm' },
    ]);
  });

  it('reads a decimal comma and a decimal point', () => {
    expect(readSpokenMeasurements('waist 84,5 cm')).toEqual([
      { type: 'waist', value: 84.5, unit: 'cm' },
    ]);
    expect(readSpokenMeasurements('chest 101.5')).toEqual([
      { type: 'chest', value: 101.5, unit: null },
    ]);
  });

  it('reads spelled-out numbers', () => {
    expect(readSpokenMeasurements('my waist is thirty two inches')).toEqual([
      { type: 'waist', value: 32, unit: 'in' },
    ]);
    expect(readSpokenMeasurements('chest one hundred and two centimeters')).toEqual([
      { type: 'chest', value: 102, unit: 'cm' },
    ]);
    expect(readSpokenMeasurements('Taille vierundachtzig')).toEqual([]);
    expect(readSpokenMeasurements('cintura ochenta y cuatro')).toEqual([
      { type: 'waist', value: 84, unit: null },
    ]);
    expect(readSpokenMeasurements('waist thirty two and a half inches')).toEqual([
      { type: 'waist', value: 32.5, unit: 'in' },
    ]);
  });

  it('ignores a clock time', () => {
    expect(readSpokenMeasurements('at 8:30 my waist is 84')).toEqual([
      { type: 'waist', value: 84, unit: null },
    ]);
  });

  it('keeps nothing from a part said twice with different numbers', () => {
    expect(readSpokenMeasurements('waist 84 waist 86')).toEqual([]);
  });

  it('reads nothing from a sentence that is not a measurement', () => {
    expect(readSpokenMeasurements('my 32 inch jeans')).toEqual([]);
    expect(readSpokenMeasurements('my arms are sore')).toEqual([]);
  });

  it('does not take a lone "in" for inches', () => {
    expect(readSpokenMeasurements('waist 84 in the morning')).toEqual([
      { type: 'waist', value: 84, unit: null },
    ]);
  });
});

describe('readSpokenMeasurementEntries', () => {
  it('converts what was said in inches to centimeters whatever the account', () => {
    const [entry] = readSpokenMeasurementEntries('waist 32 inches', 'metric');

    expect(entry.type).toBe('waist');
    expect(entry.cm).toBeCloseTo(32 * IN, 5);
  });

  it('uses the account unit when none is said', () => {
    expect(readSpokenMeasurementEntries('waist 84', 'metric')).toEqual([{ type: 'waist', cm: 84 }]);
    const [entry] = readSpokenMeasurementEntries('waist 32', 'imperial');

    expect(entry.cm).toBeCloseTo(32 * IN, 5);
  });

  it('keeps only values that are plausible for their part', () => {
    expect(readSpokenMeasurementEntries('neck 20 waist 84', 'metric')).toEqual([
      { type: 'waist', cm: 84 },
    ]);
    expect(readSpokenMeasurementEntries('arms 120', 'metric')).toEqual([]);
    expect(readSpokenMeasurementEntries('waist 32', 'metric')).toEqual([]);
    expect(readSpokenMeasurementEntries('I did arm day for 3 sets', 'metric')).toEqual([]);
  });

  it.each([
    ['neck', 24, 25, 60, 61],
    ['chest', 59, 60, 160, 161],
    ['waist', 44, 45, 160, 161],
    ['hips', 59, 60, 170, 171],
    ['arms', 14, 15, 60, 61],
    ['thighs', 29, 30, 100, 101],
    ['calves', 19, 20, 60, 61],
    ['shoulders', 79, 80, 170, 171],
  ])('accepts %s from its minimum to its maximum', (part, below, min, max, above) => {
    const read = (value: number) =>
      readSpokenMeasurementEntries(`${part} ${value} cm`, 'metric').length;

    expect([read(below), read(min), read(max), read(above)]).toEqual([0, 1, 1, 0]);
  });
});
