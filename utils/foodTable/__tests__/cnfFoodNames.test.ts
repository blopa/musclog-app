import { readFileSync } from 'fs';
import path from 'path';

import { cnfFoodNames } from '@/utils/foodTable/cnfFoodNames';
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
