import { readFileSync } from 'fs';
import { join } from 'path';

import { foodTableFilesFromPublished } from '../generate-cnf-dataset.js';
import { buildCnfFoodTable, FOOD_TABLE_NUTRIENTS } from '../lib/cnfDataset.js';

const DATA = join(__dirname, '..', '..', 'data');
const readData = (file: string) => readFileSync(join(DATA, file), 'utf8');
const tableText = readData('cnfFoodTable.json');
const namesText = readData('cnfFoodNamesEnUs.json');
const tableFile: { nutrients: number[]; foods: Record<string, (number | null)[]> } =
  JSON.parse(tableText);
const namesFile: { names: Record<string, string> } = JSON.parse(namesText);
const NUTRIENTS = [
  208, 203, 205, 204, 291, 606, 269, 307, 306, 301, 303, 304, 309, 401, 323, 320, 328, 430, 418,
  431, 432,
];

function tinyDataset(nutrients: number[] = NUTRIENTS) {
  const values = nutrients.map((): number | null => null);
  values[0] = 123.456;
  values[1] = 0.0012345;
  values[2] = 0;
  values[3] = 98765;
  const food = (code: number, group: number) => [
    code,
    `Food ${code}`,
    `Aliment ${code}`,
    '',
    '',
    group,
    '',
    '',
    values,
    [],
  ];

  return {
    edition: '2026',
    source: 'source',
    licence: 'licence',
    licenceUrl: 'url',
    nutrients,
    foods: [food(2, 1), food(5, 3)],
  };
}

describe('committed food table', () => {
  it('matches a rebuild from the published dataset byte for byte', () => {
    const rebuilt = foodTableFilesFromPublished();

    expect(rebuilt.tableText === tableText).toBe(true);
    expect(rebuilt.namesText === namesText).toBe(true);
  });

  it('keys the same foods in both files, without baby food', () => {
    const published = JSON.parse(
      readFileSync(join(DATA, '..', 'public', 'data', 'cnf', 'cnf-2026.1.json'), 'utf8')
    ) as { foods: unknown[][] };
    const babyFood = published.foods.filter((row) => row[5] === 3).map((row) => String(row[0]));
    const codes = Object.keys(tableFile.foods);

    expect(codes).toHaveLength(5894);
    expect(Object.keys(namesFile.names)).toEqual(codes);
    expect(babyFood.length).toBeGreaterThan(0);
    expect(babyFood.filter((code) => code in tableFile.foods)).toEqual([]);
  });

  it('holds the listed nutrients, one value each', () => {
    expect(FOOD_TABLE_NUTRIENTS).toEqual(NUTRIENTS);
    expect(tableFile.nutrients).toEqual(NUTRIENTS);
    expect(
      Object.values(tableFile.foods).filter((values) => values.length !== NUTRIENTS.length)
    ).toEqual([]);
  });
});

describe('buildCnfFoodTable', () => {
  it('rounds to 3 significant digits and keeps a stated zero apart from a missing value', () => {
    const { table } = buildCnfFoodTable(tinyDataset());

    expect(table.foods['2'].slice(0, 5)).toEqual([123, 0.00123, 0, 98800, null]);
  });

  it('leaves out baby food', () => {
    const { table, names } = buildCnfFoodTable(tinyDataset());

    expect(Object.keys(table.foods)).toEqual(['2']);
    expect(names).toEqual({ edition: '2026', language: 'en-us', names: { 2: 'Food 2' } });
  });

  it('refuses a dataset without a wanted nutrient', () => {
    expect(() => buildCnfFoodTable(tinyDataset(NUTRIENTS.slice(0, -1)))).toThrow('432');
  });
});
