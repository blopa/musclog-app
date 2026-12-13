import { QUICK_ACTION_MIN_WIDTH, quickActionBasis } from '@/components/nutrition/quickActionBasis';

describe('quickActionBasis', () => {
  it('is the minimum width at the default text size', () => {
    expect(quickActionBasis(1)).toBe(QUICK_ACTION_MIN_WIDTH);
  });

  it('grows with the OS text scale so two actions stop sharing a row on a phone', () => {
    const phoneRow = 360 - 32;
    const gap = 8;

    expect(2 * quickActionBasis(1) + gap).toBeLessThanOrEqual(phoneRow);
    expect(2 * quickActionBasis(1.3) + gap).toBeGreaterThan(phoneRow);
  });

  it('never shrinks below the minimum for a scale under 1', () => {
    expect(quickActionBasis(0.85)).toBe(QUICK_ACTION_MIN_WIDTH);
  });
});
