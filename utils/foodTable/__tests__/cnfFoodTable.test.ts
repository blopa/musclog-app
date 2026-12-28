import { readFileSync } from 'fs';
import path from 'path';

import { findFoodInTable } from '@/utils/foodTable/cnfFoodTable';

const readData = (file: string) =>
  JSON.parse(readFileSync(path.join(__dirname, '../../../data', file), 'utf8'));

const { names }: { names: Record<string, string> } = readData('cnfFoodNamesEnUs.json');
const table: { nutrients: number[]; foods: Record<string, (number | null)[]> } =
  readData('cnfFoodTable.json');

const find = (query: string) => {
  const food = findFoodInTable(query);
  if (!food) {
    throw new Error(`no food for ${query}`);
  }

  return { ...food, name: names[food.code] };
};

const published = (code: number, nutrient: number) =>
  table.foods[code][table.nutrients.indexOf(nutrient)] as number;

const MILLIGRAMS = 1000;
const MICROGRAMS = 1_000_000;

describe('findFoodInTable on the bundled table', () => {
  it('finds raw banana rather than a nectar', () => {
    expect(find('banana').name).toBe('Banana, raw');
  });

  it.each(['white rice', 'brown rice', 'quinoa', 'couscous'])('finds cooked %s', (query) => {
    expect(find(query).name).toMatch(/, cooked/);
  });

  it('does not answer milk with a cracker', () => {
    expect(find('milk').name).toMatch(/^Milk,/);
  });

  it('finds coffee as a drink', () => {
    const coffee = find('coffee');

    expect(coffee.name).toMatch(/^Coffee, brewed/);
    expect(coffee.per100g.kcal).toBeLessThan(20);
  });

  it('does not answer beef with beef fat', () => {
    expect(find('beef').name).toMatch(/^Beef,/);
    expect(find('beef').name).not.toBe('Beef, fat, raw');
  });

  it('finds olive oil at the energy of oil', () => {
    expect(find('olive oil').per100g.kcal).toBeCloseTo(885, -1);
  });

  it('reads another language only when the app is in it', () => {
    expect(findFoodInTable('riz blanc', undefined, 'en')).toBeNull();
  });

  it.each([
    ['es', 'arroz blanco'],
    ['nl', 'witte rijst'],
    ['pt', 'arroz branco'],
    ['ru', 'белый рис'],
    ['de', 'weißer Reis'],
    ['fr', 'riz blanc'],
    ['it', 'riso bianco'],
    ['pl', 'biały ryż'],
    ['tr', 'beyaz pirinç'],
  ] as const)('answers white rice in %s', (language, query) => {
    expect(findFoodInTable(query, undefined, language)?.code).toBe(4523);
  });

  it.each([
    ['oatmeal', 1465],
    ['bacon', 5407],
    ['milk', 61],
    ['rice', 4523],
  ])('answers the everyday word %s', (query, code) => {
    expect(findFoodInTable(query)?.code).toBe(code);
  });

  it('finds nothing for a nonsense word', () => {
    expect(findFoodInTable('xyzzyq')).toBeNull();
  });

  it('converts milligrams and micrograms to grams and keeps total carbs', () => {
    const food = find('Cheese souffle');
    const { code, microsPer100g, per100g } = food;

    expect(food.name).toBe('Cheese souffle');
    for (const [key, nutrient, divisor] of [
      ['iron', 303, MILLIGRAMS],
      ['calcium', 301, MILLIGRAMS],
      ['vitaminC', 401, MILLIGRAMS],
      ['vitaminD', 328, MICROGRAMS],
      ['vitaminB12', 418, MICROGRAMS],
    ] as const) {
      expect(published(code, nutrient)).toBeGreaterThan(0);
      expect(microsPer100g[key]).toBeCloseTo(published(code, nutrient) / divisor, 12);
    }

    expect(per100g.carbs).toBe(published(code, 205));
  });

  it('adds folic acid into folate', () => {
    const { code, microsPer100g } = find('Cheese souffle');

    expect(published(code, 431)).toBeGreaterThan(0);
    expect(published(code, 432)).toBeGreaterThan(0);
    expect(microsPer100g.folate).toBeCloseTo(
      (published(code, 431) + published(code, 432)) / MICROGRAMS,
      12
    );
    expect(microsPer100g).not.toHaveProperty('folicAcid');
  });

  it('leaves a value the table lacks absent instead of zero', () => {
    const food = find('Milk, fluid, sheep, whole');

    expect(food.name).toBe('Milk, fluid, sheep, whole');
    expect(published(food.code, 328)).toBeNull();
    expect(food.microsPer100g).not.toHaveProperty('vitaminD');
    expect(food.microsPer100g).toHaveProperty('vitaminB12');
  });
});
