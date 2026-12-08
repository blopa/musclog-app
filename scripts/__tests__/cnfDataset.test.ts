import { readFileSync } from 'fs';
import { join } from 'path';

import nutrients from '../../data/cnfNutrients.json';
import {
  DATASET_FORMAT,
  buildCnfDataset,
  parseCsv,
  serializeCnfDataset,
} from '../lib/cnfDataset.js';

const FIXTURES = join(__dirname, 'fixtures', 'cnf');
const FILES = {
  foodName: 'Food_Name.csv',
  foodGroup: 'CNF_Food_Group.csv',
  nutrientName: 'Nutrient_Name.csv',
  nutrientAmount: 'Nutrient_Amount.csv',
  measureName: 'Measure_Name.csv',
  measureWeight: 'Measure_Weight_Conversion.csv',
} as const;

type TableKey = keyof typeof FILES;

function readFixtures(overrides: Partial<Record<TableKey, (text: string) => string>> = {}) {
  const tables = {} as Record<TableKey, string>;
  for (const key of Object.keys(FILES) as TableKey[]) {
    const text = readFileSync(join(FIXTURES, FILES[key]), 'utf8');
    tables[key] = overrides[key] ? overrides[key](text) : text;
  }

  return tables;
}

function build(overrides?: Parameters<typeof readFixtures>[0]) {
  return buildCnfDataset(readFixtures(overrides), { nutrients, edition: '2026.1' });
}

type Row = [
  number,
  string,
  string,
  string,
  string,
  number,
  string,
  string,
  (number | null)[],
  [string, string, number][],
];

function foodByCode(foods: Row[], code: number): Row {
  const food = foods.find((row) => row[0] === code);
  if (!food) {
    throw new Error(`food ${code} missing`);
  }

  return food;
}

function valueOf(row: Row, code: number): number | null | undefined {
  const column = nutrients.findIndex((n) => n.code === code);
  return row[8][column];
}

describe('parseCsv', () => {
  it('strips a leading byte order mark before the first header', () => {
    expect(parseCsv('﻿code,name\n1,apple')).toEqual([
      ['code', 'name'],
      ['1', 'apple'],
    ]);
  });

  it('keeps commas inside quoted fields', () => {
    expect(parseCsv('a,"b, c",d')).toEqual([['a', 'b, c', 'd']]);
  });

  it('reads a doubled quote inside a quoted field as one quote character', () => {
    expect(parseCsv('"say ""hi"""')).toEqual([['say "hi"']]);
  });

  it('reads CRLF line endings as row breaks without empty rows', () => {
    expect(parseCsv('a,b\r\n1,2\r\n')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });
});

describe('buildCnfDataset foods', () => {
  it('keeps the nine fixture foods sorted by food code', () => {
    const { dataset } = build();
    expect(dataset.foods.map((row: Row) => row[0])).toEqual([
      2, 7, 426, 970, 1700, 2920, 2943, 3584, 7215,
    ]);
    expect(dataset.format).toBe(DATASET_FORMAT);
    expect(dataset.edition).toBe('2026.1');
    expect(dataset.nutrients).toEqual(nutrients.map((n) => n.code));
  });

  it('copies food 2 values exactly as published, keeping sodium in milligrams', () => {
    const food = foodByCode(build().dataset.foods, 2);
    expect(valueOf(food, 208)).toBe(204);
    expect(valueOf(food, 203)).toBe(9.54415);
    expect(valueOf(food, 205)).toBe(5.911);
    expect(valueOf(food, 291)).toBe(0.117);
    expect(valueOf(food, 307)).toBe(317.752);
  });

  it('stores a missing fiber value as null for food 970', () => {
    const food = foodByCode(build().dataset.foods, 970);
    expect(valueOf(food, 291)).toBeNull();
  });

  it('stores a published zero fiber value as 0 for food 2920', () => {
    const food = foodByCode(build().dataset.foods, 2920);
    expect(valueOf(food, 291)).toBe(0);
  });

  it('keeps English and French names and the alternate names of food 2920', () => {
    const food = foodByCode(build().dataset.foods, 2920);
    expect(food[1]).toBe('Carbonated drinks, cola, fast-food cola');
    expect(food[2]).toBe('Boissons gazeuses, cola, restaurant-minute');
    expect(food[3]).toContain('soft drink');
    expect(food[4]).toContain('boisson gazeuse');
  });
});

describe('buildCnfDataset measures', () => {
  it('keeps only user-defined measures weighing more than zero, sorted by grams', () => {
    const food = foodByCode(build().dataset.foods, 7215);
    expect(food[9].map((m) => m[2])).toEqual([46.072, 57.59, 115.179, 140, 144, 167, 206]);
    expect(food[9].map((m) => m[2])).toEqual([...food[9].map((m) => m[2])].sort((a, b) => a - b));
  });

  it('names a measure in English and French and keeps its gram weight', () => {
    const food = foodByCode(build().dataset.foods, 7215);
    expect(food[9]).toContainEqual(['1 medium', '1 moyen', 167]);
  });

  it('drops a measure that weighs exactly 100 g named "100 g" and keeps the others', () => {
    const food = foodByCode(build().dataset.foods, 3584);
    expect(food[9].some(([en]) => /^100\s*g$/i.test(en))).toBe(false);
    expect(food[9]).toContainEqual([
      '1 food guide serving = 75g',
      '1 portion du guide alimentaire = 75g',
      75,
    ]);
    expect(food[9].map((m) => m[2])).toEqual([56.636, 70.795, 75, 141.59]);
  });

  it('drops refuse and yield measures (type 3 and 9)', () => {
    const food = foodByCode(build().dataset.foods, 7215);
    expect(food[9].some(([en]) => en === 'core and stem' || en === 'total refuse')).toBe(false);
  });

  it('drops a user-defined measure whose weight is zero', () => {
    const { dataset } = build({
      measureWeight: (text) => text.replace('2,6,341,40.152,', '2,6,341,0,'),
    });
    const food = foodByCode(dataset.foods, 2);
    expect(food[9].map((m) => m[2])).toEqual([50.19, 100.38]);
  });
});

describe('buildCnfDataset validation', () => {
  it('throws when a nutrient is published in a unit other than the one in data/cnfNutrients.json', () => {
    expect(() =>
      build({
        nutrientName: (text) => text.replace('307,NA,Milligram,', '307,NA,Gram,'),
      })
    ).toThrow(/307/);
  });

  it('throws when a required column is missing from a file', () => {
    expect(() =>
      build({
        nutrientAmount: (text) => text.replace('Nutrient_Amount,', 'Nutrient_Xmount,'),
      })
    ).toThrow(/Nutrient_Amount/);
  });
});

describe('serializeCnfDataset', () => {
  it('produces JSON that parses back to the same dataset', () => {
    const { dataset } = build();
    expect(JSON.parse(serializeCnfDataset(dataset))).toEqual(JSON.parse(JSON.stringify(dataset)));
  });

  it('is byte-identical across two runs over the same fixtures', () => {
    expect(serializeCnfDataset(build().dataset)).toBe(serializeCnfDataset(build().dataset));
  });
});
