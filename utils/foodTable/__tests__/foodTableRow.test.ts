import { storedMealCarbs } from '@/utils/carbsConvention';
import { findFoodInTable } from '@/utils/foodTable/cnfFoodTable';
import { foodTableRow } from '@/utils/foodTable/foodTableRow';

describe('foodTableRow', () => {
  const banana = findFoodInTable('banana')!;

  it('keeps the name and grams and scales the table numbers to them', () => {
    const row = foodTableRow({ name: 'Banana', grams: 250 })!;

    expect(row.name).toBe('Banana');
    expect(row.grams).toBe(250);
    expect(row.kcal).toBeCloseTo(banana.per100g.kcal * 2.5, 1);
    expect(row.protein).toBeCloseTo(banana.per100g.protein * 2.5, 1);
    expect(row.fat).toBeCloseTo(banana.per100g.fat * 2.5, 1);
    expect(row.fiber).toBeCloseTo(banana.per100g.fiber * 2.5, 1);
  });

  it('writes net carbs, so the stored total is the table total and not doubled', () => {
    const row = foodTableRow({ name: 'Banana', grams: 250 })!;

    expect(banana.per100g.fiber).toBeGreaterThan(0);
    expect(row.carbs).toBeLessThan(banana.per100g.carbs * 2.5);
    expect(storedMealCarbs(row)).toBeCloseTo(banana.per100g.carbs * 2.5, 1);
  });

  it('carries the micros and the table code, and no food id', () => {
    const row = foodTableRow({ name: 'Banana', grams: 100 })!;

    expect(row.microsPer100g).toEqual(banana.microsPer100g);
    expect(row.tableFoodCode).toBe(banana.code);
    expect(row).not.toHaveProperty('foodId');
  });

  it('searches the English name when there is one', () => {
    const row = foodTableRow({ name: 'Arroz blanco', englishName: 'white rice', grams: 100 })!;

    expect(row.name).toBe('Arroz blanco');
    expect(row.tableFoodCode).toBe(findFoodInTable('white rice')!.code);
  });

  it('gives nothing without a match or without grams', () => {
    expect(foodTableRow({ name: 'xyzzyq', grams: 100 })).toBeNull();
    expect(foodTableRow({ name: 'Banana', grams: 0 })).toBeNull();
  });
});
