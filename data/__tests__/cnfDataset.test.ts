import { createHash } from 'crypto';
import { readFileSync } from 'fs';
import path from 'path';

import manifest from '@/data/cnfDataset.json';
import nutrientColumns from '@/data/cnfNutrients.json';
import { cnfProductFor } from '@/utils/cnf/cnfProduct';
import { parseCnfDataset } from '@/utils/cnf/cnfDataset';
import { searchCnf } from '@/utils/cnf/cnfSearch';

const datasetPath = path.join(__dirname, '../../public/data/cnf', manifest.file);
const datasetText = readFileSync(datasetPath, 'utf8');
const catalogue = parseCnfDataset(datasetText);

describe('committed Canadian Nutrient File dataset', () => {
  it('matches its manifest in SHA-256, byte length, file name and url', () => {
    expect(createHash('sha256').update(datasetText).digest('hex')).toBe(manifest.sha256);
    expect(Buffer.byteLength(datasetText, 'utf8')).toBe(manifest.bytes);
    expect(manifest.file).toBe('cnf-2026.1.json');
    expect(manifest.url.endsWith(`/data/cnf/${manifest.file}`)).toBe(true);
  });

  it('parses every food and lists the nutrient header in manifest order', () => {
    expect(catalogue.foods).toHaveLength(manifest.foodCount);
    const header = (JSON.parse(datasetText) as { nutrients: number[] }).nutrients;
    expect(header).toEqual(nutrientColumns.map((entry) => entry.code));
  });

  it('has a unique food code for every food', () => {
    const codes = catalogue.foods.map((food) => food.code);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it('reports the official values for Granny Smith apple (7215)', () => {
    const food = catalogue.byCode.get(7215)!;
    const product = cnfProductFor(catalogue, food, 'en');

    expect(product.nutrition.calories).toBe(58);
    expect(product.nutrition.protein).toBe(0.44);
    expect(product.nutrition.carbs).toBe(13.61);
    expect(product.nutrition.fiber).toBe(2.8);
    expect(product.nutrition.potassium).toBeCloseTo(0.12, 10);
    expect(product.measures).toContainEqual({ name: '1 medium', gramWeight: 167 });
  });

  it('converts the sodium of food 2 (Cheese souffle) to grams', () => {
    const product = cnfProductFor(catalogue, catalogue.byCode.get(2)!, 'en');

    expect(product.name).toBe('Cheese souffle');
    expect(product.nutrition.sodium).toBeCloseTo(0.317752, 6);
  });

  it('finds popcorn by English name', () => {
    expect(searchCnf(catalogue, 'pop', 'en').map((food) => food.code)).toContain(2920);
  });

  it('finds cheddar cheese by French name first', () => {
    const [first] = searchCnf(catalogue, 'fromage cheddar', 'fr');

    expect(first.nameFr.startsWith('Fromage cheddar')).toBe(true);
  });
});
