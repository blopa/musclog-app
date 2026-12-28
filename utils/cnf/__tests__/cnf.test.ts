import { readFileSync } from 'fs';
import { join } from 'path';

import { buildCnfDataset, serializeCnfDataset } from '../../../scripts/lib/cnfDataset.js';
import nutrients from '../../../data/cnfNutrients.json';
import { parseProductNutritionPer100g } from '@/utils/externalFoodProduct';

import { CnfDatasetError, parseCnfDataset } from '../cnfDataset';
import { cnfLanguageFor, cnfMeasureOptions, cnfProductFor, isCnfProduct } from '../cnfProduct';
import { cnfNutritionFromValues, cnfMicrosFromNutrition } from '../cnfNutrients';
import { mapCnfProductToUnified } from '../cnfMapper';
import { buildCnfSearchRows, searchCnf } from '../cnfSearch';
import { cnfSourceStatus } from '../cnfStatus';
import { isCnfUpdateAvailable, parseCnfInstallRecord } from '../cnfInstall';
import { prefersCnfFirst } from '../cnfRegion';
import type { CnfFood, CnfProduct } from '../cnfTypes';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: {
    t: (key: string, options?: object) => (options ? `${key} ${JSON.stringify(options)}` : key),
    language: 'en-US',
    resolvedLanguage: 'en-US',
  },
}));

const FIXTURES = join(__dirname, '..', '..', '..', 'scripts', '__tests__', 'fixtures', 'cnf');

function fixtureText(file: string, mutate?: (text: string) => string): string {
  const text = readFileSync(join(FIXTURES, file), 'utf8');
  return mutate ? mutate(text) : text;
}

function datasetText(
  mutate?: Partial<Record<'nutrientName' | 'measureWeight', (text: string) => string>>
): string {
  const { dataset } = buildCnfDataset(
    {
      foodName: fixtureText('Food_Name.csv'),
      foodGroup: fixtureText('CNF_Food_Group.csv'),
      nutrientName: fixtureText('Nutrient_Name.csv', mutate?.nutrientName),
      nutrientAmount: fixtureText('Nutrient_Amount.csv'),
      measureName: fixtureText('Measure_Name.csv'),
      measureWeight: fixtureText('Measure_Weight_Conversion.csv', mutate?.measureWeight),
    },
    { nutrients, edition: '2026.1' }
  );
  return serializeCnfDataset(dataset);
}

function catalogue() {
  return parseCnfDataset(datasetText());
}

function food(code: number): CnfFood {
  const found = catalogue().byCode.get(code);
  if (!found) {
    throw new Error(`food ${code} missing`);
  }
  return found;
}

function productOf(code: number, language: 'en' | 'fr' = 'en'): CnfProduct {
  return cnfProductFor(catalogue(), food(code), language);
}

function codes(foods: CnfFood[]): number[] {
  return foods.map((f) => f.code);
}

describe('parseCnfDataset', () => {
  const valid = JSON.parse(datasetText());

  it('parses the serialized fixture dataset with every food', () => {
    expect(catalogue().foods).toHaveLength(9);
    expect(catalogue().edition).toBe('2026.1');
  });

  it('rejects text that is not JSON', () => {
    expect(() => parseCnfDataset('not json')).toThrow(CnfDatasetError);
  });

  it('rejects a dataset with an unsupported format', () => {
    expect(() => parseCnfDataset(JSON.stringify({ ...valid, format: 2 }))).toThrow(CnfDatasetError);
  });

  it('rejects a food row of the wrong length', () => {
    const broken = { ...valid, foods: [valid.foods[0].slice(0, 9), ...valid.foods.slice(1)] };
    expect(() => parseCnfDataset(JSON.stringify(broken))).toThrow(CnfDatasetError);
  });

  it('rejects a serving size with weight zero', () => {
    const food0 = [...valid.foods[0]];
    food0[9] = [['1 medium', '1 moyen', 0]];
    expect(() =>
      parseCnfDataset(JSON.stringify({ ...valid, foods: [food0, ...valid.foods.slice(1)] }))
    ).toThrow(CnfDatasetError);
  });
});

describe('nutrient values', () => {
  it('converts a milligram value to grams', () => {
    expect(productOf(2).nutrition.sodium).toBeCloseTo(0.317752, 9);
  });

  it('converts a microgram value to grams', () => {
    expect(productOf(2).nutrition.vitaminB12).toBeCloseTo(6.0432e-7, 12);
    expect(productOf(2).nutrition.vitaminD).toBeCloseTo(1.973e-6, 12);
  });

  it('keeps kilocalories unchanged', () => {
    expect(productOf(2).nutrition.calories).toBe(204);
  });

  it('leaves a missing nutrient absent from the object', () => {
    expect(productOf(970).nutrition).not.toHaveProperty('fiber');
  });

  it('keeps a real zero as present and equal to 0', () => {
    expect(productOf(2920).nutrition.fiber).toBe(0);
  });

  it('maps values to fields by the nutrient table, ignoring columns with no field', () => {
    const fields = [null, 'calories'] as const;
    expect(cnfNutritionFromValues([5, 204], fields)).toEqual({ calories: 204 });
  });
});

describe('cnfMicrosFromNutrition', () => {
  it('excludes the macro fields and keeps the micronutrients', () => {
    const micros = cnfMicrosFromNutrition(productOf(2).nutrition);
    expect(micros).not.toHaveProperty('calories');
    expect(micros).not.toHaveProperty('protein');
    expect(micros).not.toHaveProperty('fat');
    expect(micros).not.toHaveProperty('carbs');
    expect(micros).not.toHaveProperty('fiber');
    expect(micros.sugar).toBeCloseTo(2.661, 9);
    expect(micros.sodium).toBeCloseTo(0.317752, 9);
    expect(micros.transFat).toBeDefined();
    expect(micros.vitaminD).toBeCloseTo(1.973e-6, 12);
  });

  it('leaves an absent nutrient absent', () => {
    expect(cnfMicrosFromNutrition(productOf(970).nutrition)).not.toHaveProperty('fiber');
  });
});

describe('category', () => {
  it('sets the category from the group name the card shows', () => {
    const product = productOf(7215);
    expect(mapCnfProductToUnified(product).category).toBe(product.groupName.trim());
  });
});

describe('carbohydrates', () => {
  it('uses the published total carbohydrate for the apple without subtracting fiber', () => {
    expect(parseProductNutritionPer100g('cnf', productOf(7215)).carbs).toBeCloseTo(13.61, 9);
    expect(parseProductNutritionPer100g('cnf', productOf(7215)).fiber).toBeCloseTo(2.8, 9);
  });

  it('maps the same total carbohydrate into the unified result', () => {
    expect(mapCnfProductToUnified(productOf(7215)).carbs).toBeCloseTo(13.61, 9);
  });
});

describe('search', () => {
  it('ranks a later whole word above leading prefixes and internal matches', () => {
    const source = catalogue();
    const foods = ['Chickpea flour', 'Peanut oil', 'Peanut pea', 'Beam', 'Earl grey'].map(
      (nameEn, index) => ({
        ...source.foods[0],
        code: index + 1,
        nameEn,
        nameFr: '',
        altEn: '',
        altFr: '',
      })
    );
    const searchable = { ...source, foods, search: buildCnfSearchRows(foods) };

    expect(codes(searchCnf(searchable, 'pea', 'en'))).toEqual([3, 2, 1]);
    expect(codes(searchCnf(searchable, 'ea', 'en'))).toEqual([5]);
  });

  it('finds a food regardless of letter case', () => {
    expect(codes(searchCnf(catalogue(), 'CHEESE', 'en'))).toContain(2);
  });

  it('finds a food regardless of accents, both ways', () => {
    expect(codes(searchCnf(catalogue(), 'souffle', 'en'))).toContain(2);
    expect(codes(searchCnf(catalogue(), 'SOUFFLÉ', 'en'))).toContain(2);
  });

  it('finds the French beef entree with the query "boeuf" through the oe ligature', () => {
    expect(codes(searchCnf(catalogue(), 'boeuf', 'fr'))).toContain(7);
  });

  it('ranks French apple foods first for the query "pomme" in French', () => {
    const results = codes(searchCnf(catalogue(), 'pomme', 'fr'));
    expect(results.indexOf(1700)).toBeLessThan(results.indexOf(7));
    expect(results.indexOf(7215)).toBeLessThan(results.indexOf(7));
    expect(Math.max(results.indexOf(1700), results.indexOf(7215))).toBeLessThan(3);
  });

  it('finds the cola through an English alternate name', () => {
    expect(codes(searchCnf(catalogue(), 'soda', 'en'))).toContain(2920);
  });

  it('requires every word of a multi-word query', () => {
    const results = codes(searchCnf(catalogue(), 'apple raw', 'en'));
    expect(results).toContain(7215);
    expect(results).not.toContain(1700);
  });

  it('returns nothing when one token matches no food', () => {
    expect(searchCnf(catalogue(), 'apple zzz', 'en')).toEqual([]);
  });

  it('matches a plural query to the singular word', () => {
    expect(codes(searchCnf(catalogue(), 'apples', 'en'))).toContain(7215);
  });

  it('returns nothing for an empty or whitespace query', () => {
    expect(searchCnf(catalogue(), '', 'en')).toEqual([]);
    expect(searchCnf(catalogue(), '   ', 'en')).toEqual([]);
  });

  it('ranks the primary-name apple foods ahead of any food that only matches in an alternate name', () => {
    const results = codes(searchCnf(catalogue(), 'apple', 'en'));
    expect(results.slice(0, 2).sort((a, b) => a - b)).toEqual([1700, 7215]);
    expect(results).toHaveLength(2);
  });

  it('returns the same order for the same query every time', () => {
    expect(codes(searchCnf(catalogue(), 'apple', 'en'))).toEqual(
      codes(searchCnf(catalogue(), 'apple', 'en'))
    );
  });
});

describe('language', () => {
  it('uses French food and measure names for the French language', () => {
    const product = productOf(7215, 'fr');
    expect(product.name).toBe('Pomme, Granny Smith, crue, avec pelure');
    expect(product.measures).toContainEqual({ name: '1 moyen', gramWeight: 167 });
  });

  it('uses English food and measure names for the English language', () => {
    const product = productOf(7215, 'en');
    expect(product.name).toBe('Apple, Granny Smith, raw, with skin');
    expect(product.measures).toContainEqual({ name: '1 medium', gramWeight: 167 });
  });

  it('resolves a French locale to French, others to English', () => {
    expect(cnfLanguageFor('fr-FR')).toBe('fr');
    expect(cnfLanguageFor('pt-BR')).toBe('en');
    expect(cnfLanguageFor(undefined)).toBe('en');
  });
});

describe('measures', () => {
  it('drops a measure whose gram weight is already listed', () => {
    const duplicate: CnfFood = {
      code: 1,
      nameEn: 'x',
      nameFr: 'x',
      altEn: '',
      altFr: '',
      group: 1,
      commentEn: '',
      commentFr: '',
      values: [],
      measures: [
        ['100 ml', '100 ml', 100],
        ['1 cup', '1 tasse', 100],
        ['1 slice', '1 tranche', 50],
      ],
    };
    expect(cnfMeasureOptions(duplicate, 'en')).toEqual([
      { name: '100 ml', gramWeight: 100 },
      { name: '1 slice', gramWeight: 50 },
    ]);
  });
});

describe('mapCnfProductToUnified', () => {
  it('gives a stable namespaced id, the cnf source and the raw product', () => {
    const product = productOf(7215);
    const unified = mapCnfProductToUnified(product);
    expect(unified.id).toBe('cnf:7215');
    expect(unified.source).toBe('cnf');
    expect(unified._raw).toBe(product);
  });
});

describe('isCnfProduct', () => {
  it('accepts a real product', () => {
    expect(isCnfProduct(productOf(7215))).toBe(true);
  });

  it('rejects a cnf-tagged object without a food code', () => {
    expect(isCnfProduct({ source: 'cnf' })).toBe(false);
  });

  it('rejects an Open Food Facts style product', () => {
    expect(isCnfProduct({ code: '3017620422003', product_name: 'Nutella' })).toBe(false);
  });
});

describe('cnfSourceStatus', () => {
  const installed = {
    version: '2026.1',
    file: 'cnf-2026.1.json',
    sha256: 'abc',
    bytes: 10,
    foodCount: 9,
    installedAt: 1,
  };
  const base = {
    enabled: true,
    checked: true,
    installed: null,
    downloading: false,
    failure: null,
    catalogueLoaded: false,
  };

  it('is off when the source is disabled', () => {
    expect(cnfSourceStatus({ ...base, enabled: false })).toBe('off');
  });

  it('is checking before the install state has been read', () => {
    expect(cnfSourceStatus({ ...base, checked: false })).toBe('checking');
  });

  it('is notInstalled when nothing is installed and nothing is running', () => {
    expect(cnfSourceStatus(base)).toBe('notInstalled');
  });

  it('is downloading while a download runs', () => {
    expect(cnfSourceStatus({ ...base, downloading: true })).toBe('downloading');
  });

  it('is failed when the last download failed', () => {
    expect(cnfSourceStatus({ ...base, failure: 'network' })).toBe('failed');
  });

  it('is loading when installed but the catalogue is not in memory yet', () => {
    expect(cnfSourceStatus({ ...base, installed })).toBe('loading');
  });

  it('is ready when installed and the catalogue is loaded', () => {
    expect(cnfSourceStatus({ ...base, installed, catalogueLoaded: true })).toBe('ready');
  });
});

describe('install record', () => {
  const record = {
    version: '2026.1',
    file: 'cnf-2026.1.json',
    sha256: 'abc',
    bytes: 10,
    foodCount: 9,
    installedAt: 1,
  };

  it('accepts a well-formed record', () => {
    expect(parseCnfInstallRecord(record)).toEqual(record);
  });

  it('rejects a file name that contains a path separator', () => {
    expect(parseCnfInstallRecord({ ...record, file: '../x.json' })).toBeNull();
  });

  it('rejects a record with a missing field', () => {
    const { sha256: _sha, ...withoutHash } = record;
    expect(parseCnfInstallRecord(withoutHash)).toBeNull();
  });

  it('reports an update only when the installed version differs from the pinned one', () => {
    expect(isCnfUpdateAvailable(record, { version: '2026.2' })).toBe(true);
    expect(isCnfUpdateAvailable(record, { version: '2026.1' })).toBe(false);
    expect(isCnfUpdateAvailable(null, { version: '2026.1' })).toBe(false);
  });
});

describe('prefersCnfFirst', () => {
  it('prefers the Canadian source for CA in any case', () => {
    expect(prefersCnfFirst('CA')).toBe(true);
    expect(prefersCnfFirst('ca')).toBe(true);
  });

  it('does not prefer it for the US or an unknown region', () => {
    expect(prefersCnfFirst('US')).toBe(false);
    expect(prefersCnfFirst(undefined)).toBe(false);
  });
});

describe('cnfMicrosFromNutrition folate total', () => {
  it('sets folate to natural folate plus folic acid and keeps folic acid', () => {
    const micros = cnfMicrosFromNutrition({ folate: 7e-6, folicAcid: 2e-6 });

    expect(micros.folate).toBeCloseTo(9e-6, 12);
    expect(micros.folicAcid).toBeCloseTo(2e-6, 12);
  });
});
