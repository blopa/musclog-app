import { macroIconVariant } from '@/utils/macroIconVariant';

describe('macroIconVariant', () => {
  it('is deterministic for the same id', () => {
    const id = 'fx-chicken-breast';

    expect(macroIconVariant(id)).toBe(macroIconVariant(id));
  });

  it('matches the FNV-1a reference value', () => {
    expect(macroIconVariant('a')).toBe(1);
    expect(macroIconVariant('food-1')).toBe(0);
  });

  it('always returns 0, 1 or 2', () => {
    for (let index = 0; index < 500; index += 1) {
      const variant = macroIconVariant(`food-${index}`);

      expect([0, 1, 2]).toContain(variant);
    }
  });

  it('spreads ids across all three variants', () => {
    const counts = [0, 0, 0];

    for (let index = 0; index < 300; index += 1) {
      counts[macroIconVariant(`meal-${index}`)] += 1;
    }

    for (const count of counts) {
      expect(count).toBeGreaterThan(60);
    }
  });

  it('respects a custom variant count and guards non-positive counts', () => {
    for (let index = 0; index < 100; index += 1) {
      const variant = macroIconVariant(`item-${index}`, 5);

      expect(variant).toBeGreaterThanOrEqual(0);
      expect(variant).toBeLessThan(5);
    }

    expect(macroIconVariant('item-1', 1)).toBe(0);
    expect(macroIconVariant('item-1', 0)).toBe(0);
    expect(macroIconVariant('item-1', -2)).toBe(0);
  });
});
