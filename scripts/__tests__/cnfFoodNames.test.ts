import { existsSync, readFileSync } from 'fs';

import { LOCALES, namesFile, namesTextFromCommitted } from '../generate-cnf-food-names.js';
import { buildCnfFoodNames } from '../lib/cnfFoodNames.js';

const food = (code: number, en: string, fr = en, otherEn = '', otherFr = '', group = 1) => [
  code,
  en,
  fr,
  otherEn,
  otherFr,
  group,
];

const dataset = (...foods: unknown[][]) => ({ edition: '2026', foods });

describe('committed food names', () => {
  const generated = Object.keys(LOCALES).filter((language) => existsSync(namesFile(language)));

  it('has at least the two languages Health Canada publishes', () => {
    expect(generated).toEqual(expect.arrayContaining(['en', 'fr']));
  });

  it.each(generated)('matches a rebuild byte for byte: %s', (language) => {
    expect(namesTextFromCommitted(language) === readFileSync(namesFile(language), 'utf8')).toBe(
      true
    );
  });
});

describe('buildCnfFoodNames', () => {
  it('keeps published names and turns other names into aliases', () => {
    const data = dataset(
      food(1, 'Chickpeas, raw', 'Pois chiches, crus', 'garbanzo, "bengal gram"')
    );

    expect(buildCnfFoodNames(data, 'en')).toEqual({
      names: { 1: 'Chickpeas, raw' },
      aliases: { 1: ['garbanzo', 'bengal gram'] },
    });
    expect(buildCnfFoodNames(data, 'fr')).toEqual({
      names: { 1: 'Pois chiches, crus' },
      aliases: {},
    });
  });

  it('leaves out claims, repeats of the name and dropped names', () => {
    const data = dataset(
      food(1, 'Milk, skim', 'Lait', 'fat free, no fat, low in fat, skimmed milk, milk, dropped one')
    );

    expect(buildCnfFoodNames(data, 'en', { overrides: { drop: ['dropped one'] } }).aliases).toEqual(
      { 1: 'skimmed milk' }
    );
  });

  it('leaves out a name many foods share or other foods are already called', () => {
    const shared = dataset(
      ...[1, 2, 3, 4, 5].map((code) => food(code, `Food ${code}`, '', 'tag word'))
    );
    const taken = dataset(
      food(1, 'Pie, savoury', '', 'ham'),
      ...[2, 3, 4].map((code) => food(code, `Ham, style ${code}`))
    );

    expect(buildCnfFoodNames(shared, 'en').aliases).toEqual({});
    expect(buildCnfFoodNames(taken, 'en').aliases).toEqual({});
  });

  it('adds a name for a synonym and applies per food corrections', () => {
    const data = dataset(food(1, 'Yogourt, plain'), food(2, 'Water'));
    const overrides = {
      words: { yogourt: ['yogurt'] },
      foods: { 1: { also: ['curd'] }, 2: { name: 'Water, tap' } },
    };

    expect(buildCnfFoodNames(data, 'en', { overrides })).toEqual({
      names: { 1: ['Yogourt, plain', 'yogurt, plain'], 2: 'Water, tap' },
      aliases: { 1: 'curd' },
    });
  });

  it('composes a translated name, preferring a translation for that head', () => {
    const data = dataset(food(1, 'Egg, white'), food(2, 'Bread, white'));
    const translations = { Egg: 'huevo', Bread: 'pan', white: 'blanco', 'Egg|white': 'clara' };

    expect(buildCnfFoodNames(data, 'es', { translations }).names).toEqual({
      1: 'huevo, clara',
      2: 'pan, blanco',
    });
  });

  it('leaves out baby food', () => {
    const data = dataset(food(1, 'Apple'), food(2, 'Apple sauce', '', '', '', 3));

    expect(Object.keys(buildCnfFoodNames(data, 'en').names)).toEqual(['1']);
  });

  it('refuses a missing translation or a correction for an unknown food', () => {
    const data = dataset(food(1, 'Apple'));

    expect(() => buildCnfFoodNames(data, 'es', { translations: {} })).toThrow('Apple');
    expect(() =>
      buildCnfFoodNames(data, 'en', { overrides: { foods: { 9: { also: ['x'] } } } })
    ).toThrow('9');
  });
});
