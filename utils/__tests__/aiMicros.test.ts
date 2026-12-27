import { plausibleMicrosPer100g } from '../aiMicros';

describe('plausibleMicrosPer100g', () => {
  it('caps small overshoots against fat/carbs and drops impossible amounts', () => {
    expect(
      plausibleMicrosPer100g(
        { saturatedFat: 12.5, sugar: 31, sodium: 60, potassium: 0.3 },
        { fat: 12, carbs: 30 }
      )
    ).toEqual({ saturatedFat: 12, sugar: 30, potassium: 0.3 });
  });

  it('drops a vitamin or mineral no food holds that much of, such as mg read as g', () => {
    expect(
      plausibleMicrosPer100g({ vitaminC: 53, vitaminD: 0.01, iron: 0.002 }, { fat: 1, carbs: 10 })
    ).toEqual({ iron: 0.002 });
  });

  it('returns undefined when no plausible micronutrients remain', () => {
    expect(plausibleMicrosPer100g({ sodium: 60 }, { fat: 10, carbs: 10 })).toBeUndefined();
  });
});
