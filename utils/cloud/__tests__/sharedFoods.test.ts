import type { SyncRow } from '@/utils/cloud/documentRows';
import {
  SHARED_FOOD_COLUMNS,
  SHARED_FOOD_PROVIDERS,
  shareableFood,
  type SharedFood,
  sharedFoodId,
  withoutSharedPart,
  withSharedPart,
} from '@/utils/cloud/sharedFoods';

const food = (over: Partial<SyncRow> = {}): SyncRow => ({
  id: 'food-1',
  created_at: 10,
  updated_at: 10,
  name: 'Oats',
  brand: 'Quaker',
  calories: 380,
  protein: 13,
  carbs: 68,
  fat: 7,
  source: 'openfood',
  external_id: '3017620425035',
  image_url: 'https://example.com/oats.jpg',
  is_ai_generated: false,
  ...over,
});

const sharedFrom = (row: SyncRow): SharedFood => shareableFood(row) as SharedFood;

describe('sharedFoodId', () => {
  it.each(SHARED_FOOD_PROVIDERS)('prefixes a %s id with its provider', (provider) => {
    expect(sharedFoodId(provider, '123')).toBe(`${provider}:123`);
  });

  it('does not repeat a prefix the external id already has', () => {
    expect(sharedFoodId('cnf', 'cnf:123')).toBe('cnf:123');
  });

  it.each(['user', 'ai', 'unknown', '', null, undefined])('is null for the source %s', (source) => {
    expect(sharedFoodId(source, '123')).toBeNull();
  });

  it.each(['', null, undefined])('is null for the external id %s', (externalId) => {
    expect(sharedFoodId('usda', externalId)).toBeNull();
  });

  it.each(['a b', 'a/b', 'a:b', 'é', 'x'.repeat(65)])('is null for the id %s', (externalId) => {
    expect(sharedFoodId('usda', externalId)).toBeNull();
  });

  it('accepts an id of 64 characters', () => {
    expect(sharedFoodId('usda', 'x'.repeat(64))).toBe(`usda:${'x'.repeat(64)}`);
  });
});

describe('shareableFood', () => {
  it('returns only the shared columns', () => {
    const shared = sharedFrom(food({ is_favorite: true, deleted_at: null }));
    const allowed: readonly string[] = SHARED_FOOD_COLUMNS;
    expect(Object.keys(shared).filter((column) => !allowed.includes(column))).toEqual([]);
    expect(shared.name).toBe('Oats');
  });

  it.each<[string, Partial<SyncRow>]>([
    ['edited after creation', { updated_at: 11 }],
    ['deleted', { deleted_at: 12 }],
    ['a tombstone', { gone: 'deleted' }],
    ['AI generated', { is_ai_generated: true }],
    ['shown with an http image', { image_url: 'http://example.com/oats.jpg' }],
    ['given a negative number', { fat: -1 }],
    ['given NaN', { fat: Number.NaN }],
    ['given an infinite number', { calories: Number.POSITIVE_INFINITY }],
    ['given an over-long text', { name: 'x'.repeat(201) }],
    ['nameless', { name: null }],
  ])('is null for a food that is %s', (_name, over) => {
    expect(shareableFood(food(over))).toBeNull();
  });
});

describe('folding a row against its shared food', () => {
  const shared = sharedFrom(food());

  it.each<[string, SyncRow]>([
    ['an identical food', food()],
    ['edited macros and name', food({ name: 'My oats', protein: 20, updated_at: 30 })],
    ['a personal column', food({ is_favorite: true })],
    ['a tombstone', food({ gone: 'deleted' })],
  ])('unfolds to the same row for %s', (_name, row) => {
    expect(withSharedPart(withoutSharedPart(row, shared), shared)).toEqual(row);
  });

  it('unfolds without a shared column the person cleared', () => {
    const { brand, ...row } = food();
    const folded = withoutSharedPart(row as SyncRow, shared);
    expect(withSharedPart(folded, shared)).toEqual(row);
  });

  it('stores only what differs from the shared food', () => {
    const folded = withoutSharedPart(food({ protein: 20 }), shared);
    expect(folded.protein).toBe(20);
    expect(folded).not.toHaveProperty('name');
  });

  it('returns a row stored before the shared food existed unchanged', () => {
    const row = food({ name: 'My oats' });
    expect(withSharedPart(row, shared)).toBe(row);
  });

  it("unfolds another person's row to their own values", () => {
    const { fat, ...theirs } = food({
      id: 'food-2',
      name: 'Porridge',
      calories: 100,
      fiber: 9,
      is_favorite: true,
    });
    const folded = withoutSharedPart(theirs as SyncRow, shared);
    expect(withSharedPart(folded, shared)).toEqual(theirs);
  });
});
