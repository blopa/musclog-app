import { readFileSync } from 'fs';
import path from 'path';

import { cnfFoodNames, foodTableLanguage, foodTableName } from '@/utils/foodTable/cnfFoodNames';
import { composeFoodName } from '@/utils/foodTable/composeFoodName';
import { nutritionRules } from '@/utils/rules/nutrition';

const ROOT = path.join(__dirname, '../../..');
const readJson = (file: string) => JSON.parse(readFileSync(path.join(ROOT, file), 'utf8'));

const published: { foods: [number, string][] } = readJson(
  `public/data/cnf/${readJson('data/cnfDataset.json').file}`
);
const publishedName = new Map(published.foods.map(([code, name]) => [code, name]));

type Language = keyof typeof nutritionRules.foodTable.words;

const LANGUAGES = Object.keys(nutritionRules.foodTable.words) as Language[];
const english = cnfFoodNames('en').map(({ code }) => code);

describe('foodTableName', () => {
  it.each(LANGUAGES)('gives one food the name the whole list gives it: %s', (language) => {
    const foods = cnfFoodNames(language);

    for (const { code, names } of [foods[0], foods[Math.floor(foods.length / 2)]]) {
      expect(foodTableName(code, language)).toBe(names[0]);
    }
  });

  it('has no name for a code the table does not list', () => {
    expect(foodTableName(999999999, 'es')).toBeUndefined();
  });

  it('has no name where the names are stubbed out, as on the web', () => {
    jest.isolateModules(() => {
      jest.doMock('@/data/cnfFoodNamesEnUs.json', () => require('../../../cnf-food-table-stub.js'));
      jest.doMock('@/data/cnfFoodNamesEsEs.json', () => require('../../../cnf-food-table-stub.js'));
      const stubbed = require('@/utils/foodTable/cnfFoodNames') as {
        foodTableName: typeof foodTableName;
      };

      expect(stubbed.foodTableName(61, 'en')).toBeUndefined();
      expect(stubbed.foodTableName(61, 'es')).toBeUndefined();
      jest.dontMock('@/data/cnfFoodNamesEnUs.json');
      jest.dontMock('@/data/cnfFoodNamesEsEs.json');
    });
  });

  it.each([
    ['pt-BR', 'pt'],
    ['de', 'de'],
    ['ja-JP', 'en'],
    [undefined, 'en'],
  ])('reads the table language of the app locale %s', (locale, language) => {
    expect(foodTableLanguage(locale)).toBe(language);
  });
});

describe('cnfFoodNames', () => {
  it.each(LANGUAGES)('names every food of the table: %s', (language) => {
    const foods = cnfFoodNames(language);

    expect(foods.map(({ code }) => code)).toEqual(english);
    expect(foods.filter(({ names }) => !names[0] || /(^|, )(,|$)/.test(names[0]))).toEqual([]);
  });

  it('composes a translated name from the published English one', () => {
    const { segments } = readJson('data/cnfFoodNamesEsEs.json');

    for (const { code, names } of cnfFoodNames('es')) {
      expect(names).toEqual([composeFoodName(publishedName.get(code) as string, segments)]);
    }
  });

  it('translates the parts of a name', () => {
    const rice = cnfFoodNames('es').find(({ code }) => code === 4523);

    expect(publishedName.get(4523)).toBe('Grains, rice, white, long-grain, regular, cooked');
    expect(rice?.names[0]).toContain('arroz');
    expect(rice?.aliases).toEqual(['arroz', 'arroz blanco']);
  });
});
