import { amountPer100g } from '@/utils/per100g';

describe('amountPer100g', () => {
  it('scales an amount held by some grams to per 100 g', () => {
    expect(amountPer100g(50, 250)).toBe(20);
  });
});
