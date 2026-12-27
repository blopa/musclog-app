import { renderHook } from '@testing-library/react';

import type Food from '@/database/models/Food';
import { useLocalFoodResult } from '@/hooks/useLocalFoodResult';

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

  it('uses the built-in origin label when the food has no brand', () => {
    const { result } = renderHook(() => useLocalFoodResult());

    const item = result.current(foodRecord({ brand: '', source: 'foundation' }), undefined);

    expect(item.description).toContain('"brand":"foodSearch.builtInFoodLabel"');
  });
});
