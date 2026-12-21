import { foodOriginLabelKey } from '@/utils/foodOriginLabel';

describe('foodOriginLabelKey', () => {
  it('labels built-in foundation foods as built-in', () => {
    expect(foodOriginLabelKey('foundation')).toBe('foodSearch.builtInFoodLabel');
  });

  it('labels foods from external databases as imported', () => {
    expect(foodOriginLabelKey('usda')).toBe('foodSearch.importedFoodLabel');
    expect(foodOriginLabelKey('cnf')).toBe('foodSearch.importedFoodLabel');
    expect(foodOriginLabelKey('openfood')).toBe('foodSearch.importedFoodLabel');
    expect(foodOriginLabelKey('musclog')).toBe('foodSearch.importedFoodLabel');
  });

  it('labels user, AI and unknown foods as custom', () => {
    expect(foodOriginLabelKey('user')).toBe('foodSearch.customFoodLabel');
    expect(foodOriginLabelKey('ai')).toBe('foodSearch.customFoodLabel');
    expect(foodOriginLabelKey(undefined)).toBe('foodSearch.customFoodLabel');
    expect(foodOriginLabelKey(null)).toBe('foodSearch.customFoodLabel');
  });
});
