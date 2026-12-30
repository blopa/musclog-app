import {
  defaultShoppingUnit,
  formatShoppingUnit,
  isBulkyShoppingUnit,
  isShoppingUnit,
  normalizeShoppingUnit,
  SHOPPING_UNIT_IDS,
  SHOPPING_UNIT_LABEL_KEYS,
  SHOPPING_UNITS,
  shoppingUnitsFor,
} from '@/utils/shoppingUnits';

describe('shoppingUnits', () => {
  it.each([
    ['gramos', 'g'],
    ['Stück', 'pcs'],
    ['литров', 'l'],
    ['puszka', 'can'],
    ['bouteilles', 'bottle'],
  ])('reads %s', (unit, expected) => {
    expect(normalizeShoppingUnit(unit)).toBe(expected);
  });

  it('identifies canonical shopping unit IDs with isShoppingUnit', () => {
    for (const id of SHOPPING_UNIT_IDS) {
      expect(isShoppingUnit(id)).toBe(true);
    }

    expect(isShoppingUnit('lbs')).toBe(false);
    expect(isShoppingUnit('handfuls')).toBe(false);
    expect(isShoppingUnit('')).toBe(false);
    expect(isShoppingUnit(null)).toBe(false);
    expect(isShoppingUnit(123)).toBe(false);
  });

  it('returns the default shopping unit for metric and imperial systems', () => {
    expect(defaultShoppingUnit('metric')).toBe('g');
    expect(defaultShoppingUnit('imperial')).toBe('oz');
  });

  it('normalizes canonical IDs, casing/whitespace, aliases, and invalid values', () => {
    expect(normalizeShoppingUnit('g')).toBe('g');
    expect(normalizeShoppingUnit('  KG  ')).toBe('kg');
    expect(normalizeShoppingUnit('Fl_Oz')).toBe('fl_oz');

    expect(normalizeShoppingUnit('lbs')).toBe('lb');
    expect(normalizeShoppingUnit('grams')).toBe('g');
    expect(normalizeShoppingUnit('  fl oz ')).toBe('fl_oz');
    expect(normalizeShoppingUnit('fl. oz.')).toBe('fl_oz');
    expect(normalizeShoppingUnit('pieces')).toBe('pcs');
    expect(normalizeShoppingUnit('tins')).toBe('can');

    expect(normalizeShoppingUnit('')).toBeUndefined();
    expect(normalizeShoppingUnit('   ')).toBeUndefined();
    expect(normalizeShoppingUnit(null)).toBeUndefined();
    expect(normalizeShoppingUnit(undefined)).toBeUndefined();
    expect(normalizeShoppingUnit('handfuls')).toBeUndefined();
    expect(normalizeShoppingUnit('scoop')).toBeUndefined();
  });

  it('returns system units and appends cross-system current units without duplication', () => {
    expect(shoppingUnitsFor('metric')).toEqual(SHOPPING_UNITS.metric);
    expect(shoppingUnitsFor('imperial')).toEqual(SHOPPING_UNITS.imperial);

    expect(shoppingUnitsFor('metric', 'g')).toEqual(SHOPPING_UNITS.metric);
    expect(shoppingUnitsFor('metric', 'lb')).toEqual([...SHOPPING_UNITS.metric, 'lb']);
    expect(shoppingUnitsFor('imperial', 'ml')).toEqual([...SHOPPING_UNITS.imperial, 'ml']);
    expect(shoppingUnitsFor('imperial', 'g')).toEqual(SHOPPING_UNITS.imperial);
  });

  it('marks only g and ml as bulky units', () => {
    expect(isBulkyShoppingUnit('g')).toBe(true);
    expect(isBulkyShoppingUnit('ml')).toBe(true);
    expect(isBulkyShoppingUnit('kg')).toBe(false);
    expect(isBulkyShoppingUnit('l')).toBe(false);
    expect(isBulkyShoppingUnit('oz')).toBe(false);
    expect(isBulkyShoppingUnit('lb')).toBe(false);
    expect(isBulkyShoppingUnit('pcs')).toBe(false);
  });

  it('translates known units (including aliases) and falls back unchanged for legacy strings', () => {
    const t = jest.fn((key: string) => `t:${key}`);

    expect(formatShoppingUnit('g', t)).toBe(`t:${SHOPPING_UNIT_LABEL_KEYS.g}`);
    expect(formatShoppingUnit('lbs', t)).toBe(`t:${SHOPPING_UNIT_LABEL_KEYS.lb}`);
    expect(t).toHaveBeenCalledTimes(2);

    expect(formatShoppingUnit('handfuls', t)).toBe('handfuls');
    expect(t).toHaveBeenCalledTimes(2);
  });
});
