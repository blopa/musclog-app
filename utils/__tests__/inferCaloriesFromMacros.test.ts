import {
  inferCaloriesFromMacrosPer100g,
  resolveRoundedPer100gCaloriesForDisplay,
} from '@/utils/inferCaloriesFromMacros';

describe('inferCaloriesFromMacros', () => {
  describe('inferCaloriesFromMacrosPer100g', () => {
    it('should calculate calories correctly with positive values', () => {
      expect(inferCaloriesFromMacrosPer100g(10, 20, 5, 2)).toBe(161);
    });

    it('should clamp negative macros to 0', () => {
      expect(inferCaloriesFromMacrosPer100g(-10, -20, -5, -2)).toBe(0);
    });

    it('should handle digestible carbs clamping', () => {
      expect(inferCaloriesFromMacrosPer100g(0, 10, 0, 20)).toBe(40);
    });

    it('should handle alcohol', () => {
      expect(inferCaloriesFromMacrosPer100g(0, 0, 0, 0, 10)).toBe(70);
    });

    it('should clamp negative alcohol to 0', () => {
      expect(inferCaloriesFromMacrosPer100g(0, 0, 0, 0, -10)).toBe(0);
    });
  });

  describe('resolveRoundedPer100gCaloriesForDisplay', () => {
    it('should return existing calories if positive', () => {
      expect(resolveRoundedPer100gCaloriesForDisplay({ calories: 150 })).toBe(150);
    });

    it('should infer calories if calories is 0 and macros exist', () => {
      expect(
        resolveRoundedPer100gCaloriesForDisplay({
          calories: 0,
          protein: 10,
          carbs: 20,
          fat: 5,
          fiber: 2,
        })
      ).toBe(161);
    });

    it('should clamp inferred calories to 0 even if macros are negative', () => {
      expect(
        resolveRoundedPer100gCaloriesForDisplay({
          calories: 0,
          protein: -10,
          carbs: -20,
          fat: -5,
          fiber: -2,
        })
      ).toBe(0);
    });
  });
});
