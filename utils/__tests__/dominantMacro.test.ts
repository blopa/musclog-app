import { dominantMacro } from '@/utils/dominantMacro';

describe('dominantMacro', () => {
  it('picks the macro with the most calories, not the most grams', () => {
    expect(dominantMacro({ protein: 20, carbs: 20, fat: 12 })).toBe('fat');
  });

  it('picks protein when it carries the most calories', () => {
    expect(dominantMacro({ protein: 30, carbs: 10, fat: 5 })).toBe('protein');
  });

  it('picks carbs when they carry the most calories', () => {
    expect(dominantMacro({ carbs: 60, protein: 5, fat: 2 })).toBe('carbs');
  });

  it('subtracts fiber from carbs before comparing', () => {
    expect(dominantMacro({ carbs: 30, fiber: 28, protein: 5, fat: 0 })).toBe('protein');
  });

  it('prefers protein over carbs and fat on a calorie tie', () => {
    expect(dominantMacro({ protein: 9, carbs: 9, fat: 4 })).toBe('protein');
  });

  it('prefers carbs over fat on a calorie tie', () => {
    expect(dominantMacro({ carbs: 9, fat: 4 })).toBe('carbs');
  });

  it('returns null when nothing usable is present', () => {
    expect(dominantMacro({})).toBeNull();
    expect(dominantMacro({ protein: 0, carbs: 0, fat: 0 })).toBeNull();
    expect(dominantMacro({ protein: null, carbs: undefined, fat: null })).toBeNull();
    expect(dominantMacro({ protein: Number.NaN, carbs: Number.NaN, fat: Number.NaN })).toBeNull();
    expect(dominantMacro({ protein: -10, carbs: -5, fat: -3 })).toBeNull();
  });
});
