import { renderHook } from '@testing-library/react';

import type Food from '@/database/models/Food';
import { useLocalFoodResult, useRecentFoodResults } from '@/hooks/useLocalFoodResult';
import { resolveRoundedPer100gCaloriesForDisplay } from '@/utils/inferCaloriesFromMacros';

jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ units: 'metric' }) }));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({ formatEnergyWithUnit: (kcal: number) => `${kcal} kcal` }),
}));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key}|${JSON.stringify(options)}` : key,
  }),
}));

function foodRecord(overrides: Partial<Food> = {}): Food {
  return {
    id: 'food-1',
    name: 'Oats',
    brand: 'Mill',
    imageUrl: 'https://example.com/oats.jpg',
    source: 'openfood',
    calories: 380,
    protein: 13,
    carbs: 60,
    fat: 7,
    fiber: 10,
    ...overrides,
  } as unknown as Food;
}

describe('useLocalFoodResult', () => {
  it('maps a stored food to a local result that keeps its origin', () => {
    const { result } = renderHook(() => useLocalFoodResult());

    const item = result.current(foodRecord(), '100 g');

    expect(item).toMatchObject({
      id: 'food-1',
      name: 'Oats',
      brand: 'Mill',
      source: 'local',
      originSource: 'openfood',
      calories: 380,
      protein: 13,
      carbs: 60,
      fat: 7,
      fiber: 10,
    });
    expect(item._raw).toEqual(expect.objectContaining({ id: 'food-1' }));
  });

  it('passes the serving size through', () => {
    const { result } = renderHook(() => useLocalFoodResult());

    expect(result.current(foodRecord(), '1 cup').serving_size).toBe('1 cup');
    expect(result.current(foodRecord(), undefined).serving_size).toBeUndefined();
  });

  it('turns an empty image URL into undefined', () => {
    const { result } = renderHook(() => useLocalFoodResult());

    expect(result.current(foodRecord({ imageUrl: '' }), undefined).imageUrl).toBeUndefined();
  });

  it('fills in calories from the macros when the stored calories are 0', () => {
    const { result } = renderHook(() => useLocalFoodResult());

    const item = result.current(foodRecord({ calories: 0 }), undefined);

    const expected = resolveRoundedPer100gCaloriesForDisplay({
      calories: 0,
      protein: 13,
      carbs: 60,
      fat: 7,
      fiber: 10,
    });
    expect(expected).toBeGreaterThan(0);
    expect(item.calories).toBe(expected);
  });

  it('keeps 0 calories for a food with no calories and no macros', () => {
    const { result } = renderHook(() => useLocalFoodResult());

    const item = result.current(
      foodRecord({
        calories: 0,
        protein: undefined,
        carbs: undefined,
        fat: undefined,
        fiber: undefined,
      }),
      undefined
    );

    expect(item.calories).toBe(0);
  });

  it('uses the built-in origin label when the food has no brand', () => {
    const { result } = renderHook(() => useLocalFoodResult());

    const item = result.current(foodRecord({ brand: '', source: 'foundation' }), undefined);

    expect(item.description).toContain('"brand":"foodSearch.builtInFoodLabel"');
  });
});

describe('useRecentFoodResults', () => {
  it('keeps each entry last gram weight and passes the serving size through', () => {
    const entries = [
      { food: foodRecord({ id: 'food-1' }), lastGramWeight: 80 },
      { food: foodRecord({ id: 'food-2', name: 'Rice' }), lastGramWeight: 150 },
    ];
    const { result } = renderHook(() => useRecentFoodResults(entries, '100 g'));

    expect(result.current).toHaveLength(2);
    expect(result.current[0]).toMatchObject({
      id: 'food-1',
      lastGramWeight: 80,
      serving_size: '100 g',
    });
    expect(result.current[1]).toMatchObject({
      id: 'food-2',
      name: 'Rice',
      lastGramWeight: 150,
      serving_size: '100 g',
    });
  });
});
