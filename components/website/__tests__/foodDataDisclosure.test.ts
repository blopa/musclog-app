import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';

const ROOT = join(__dirname, '..', '..', '..');
const LOCALES_DIR = join(ROOT, 'lang', 'locales');

const locales = readdirSync(LOCALES_DIR).filter((name) =>
  statSync(join(LOCALES_DIR, name)).isDirectory()
);

type Json = Record<string, unknown>;

function load(locale: string): Json {
  return JSON.parse(readFileSync(join(LOCALES_DIR, locale, 'website.json'), 'utf8')) as Json;
}

function at(obj: unknown, path: string): unknown {
  return path
    .split('.')
    .reduce<unknown>(
      (node, part) =>
        node !== null && typeof node === 'object' ? (node as Json)[part] : undefined,
      obj
    );
}

const TYPES_COLLECTED = 'website.privacy.sections.collecting.typesCollected.items';
const FOOD_DATA = 'website.privacy.sections.collecting.foodData.content';
const DISCLAIMER_FOOD_DATA = 'website.terms.sections.disclaimer.content4';

const english = load('en-us');
const englishItems = at(english, TYPES_COLLECTED) as string[];

describe('Privacy and Terms: what the food databases receive and how far to trust them', () => {
  it('English names product pictures, the image server and the services being independent', () => {
    const foodData = String(at(english, FOOD_DATA));

    expect(foodData).toContain('technical details');
    expect(foodData).toContain('Product pictures are loaded straight from the server');
    expect(foodData).toContain('run independently of Musclog');
    expect(englishItems.some((item) => item.startsWith('Requests for product pictures'))).toBe(
      true
    );
  });

  it.each(locales)('%s carries the same list, the brands and the food-data warning', (locale) => {
    const website = load(locale);
    const items = at(website, TYPES_COLLECTED) as unknown[];
    const foodData = String(at(website, FOOD_DATA));
    const warning = String(at(website, DISCLAIMER_FOOD_DATA) ?? '');

    expect(items).toHaveLength(englishItems.length);
    for (const item of items) {
      expect(String(item).trim()).not.toBe('');
    }

    expect(foodData).toContain('Open Food Facts');
    expect(foodData).toContain('USDA');
    expect(warning.trim()).not.toBe('');
    expect(warning).toContain('Open Food Facts');
    expect(warning).toContain('USDA FoodData Central');
  });

  it('the terms page renders the food-data warning after the AI output line', () => {
    const page = readFileSync(join(ROOT, 'app', '(website)', '[locale]', 'terms.web.tsx'), 'utf8');

    expect(page.indexOf("t('sections.disclaimer.content3')")).toBeGreaterThan(-1);
    expect(page.indexOf("t('sections.disclaimer.content4')")).toBeGreaterThan(
      page.indexOf("t('sections.disclaimer.content3')")
    );
  });
});
