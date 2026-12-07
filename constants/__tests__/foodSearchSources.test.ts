import {
  DEFAULT_FOOD_SEARCH_SOURCE,
  defaultFoodSearchSourceForRegion,
  isFoodSourceEnabled,
  normalizeFoodSearchSource,
  setFoodSourceEnabled,
} from '@/constants/settings';

const DEFAULT_PROVIDERS = ['openfood', 'usda', 'musclog'];

describe('food search sources with Canadian Nutrient File', () => {
  it('turns cnf on and off without touching the other providers', () => {
    const on = setFoodSourceEnabled(DEFAULT_FOOD_SEARCH_SOURCE, 'cnf', true);

    expect(isFoodSourceEnabled(on, 'cnf')).toBe(true);
    expect(JSON.parse(on)).toEqual([...DEFAULT_PROVIDERS, 'cnf']);

    const off = setFoodSourceEnabled(on, 'cnf', false);

    expect(isFoodSourceEnabled(off, 'cnf')).toBe(false);
    expect(JSON.parse(off)).toEqual(DEFAULT_PROVIDERS);
  });

  it.each([null, '', 'both', 'openfood+usda', '["openfood","usda","musclog"]'])(
    'never enables cnf from the stored value %p',
    (stored) => {
      expect(isFoodSourceEnabled(normalizeFoodSearchSource(stored), 'cnf')).toBe(false);
    }
  );

  it.each(['CA', 'ca'])('enables cnf with the three defaults for region %s', (region) => {
    expect(JSON.parse(defaultFoodSearchSourceForRegion(region))).toEqual([
      ...DEFAULT_PROVIDERS,
      'cnf',
    ]);
  });

  it.each(['US', undefined, null])('keeps the old default for region %p', (region) => {
    expect(defaultFoodSearchSourceForRegion(region)).toBe(DEFAULT_FOOD_SEARCH_SOURCE);
  });

  it('drops unknown provider names from a stored list', () => {
    const normalized = normalizeFoodSearchSource('["usda","tesco","cnf","unknown"]');

    expect(JSON.parse(normalized)).toEqual(['usda', 'cnf']);
  });
});
