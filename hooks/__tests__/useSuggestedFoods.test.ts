/**
 * @jest-environment jsdom
 */

import { renderHook, waitFor } from '@testing-library/react';

import type { MealType } from '@/database/models/NutritionLog';
import { NutritionService } from '@/database/services/NutritionService';
import { useSuggestedFoods } from '@/hooks/useSuggestedFoods';
import { handleError } from '@/utils/handleError';

jest.mock('@/database/services/NutritionService', () => ({
  NutritionService: { getMostEatenFoodsByMealType: jest.fn(), getMostEatenFoods: jest.fn() },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const service = NutritionService as unknown as Record<string, jest.Mock>;

type Props = { mealType: MealType; enabled: boolean };

function entries(...ids: string[]) {
  return ids.map((id) => ({ food: { id }, count: 1 }));
}

function setup(initialProps: Props) {
  const renders: { mealType: MealType; isLoading: boolean; ids: string[] | null }[] = [];
  const hook = renderHook(
    ({ mealType, enabled }: Props) => {
      const result = useSuggestedFoods(mealType, enabled);
      renders.push({
        mealType,
        isLoading: result.isLoading,
        ids: result.foods ? result.foods.map((food) => food.id) : null,
      });
      return result;
    },
    { initialProps }
  );

  return { ...hook, renders };
}

describe('useSuggestedFoods', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    service.getMostEatenFoodsByMealType.mockImplementation(async (mealType: MealType) =>
      entries(`${mealType}-food`)
    );
    service.getMostEatenFoods.mockResolvedValue(entries('overall'));
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('suggests what is eaten at that meal, titled for it', async () => {
    const { result } = setup({ mealType: 'lunch', enabled: true });
    expect(result.current.isLoading).toBe(true);

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.foods?.map((food) => food.id)).toEqual(['lunch-food']);
    expect(result.current.titleKey).toBe('foodSearch.commonLunchFoods');
  });

  it('never shows one meal type’s foods as loaded for another', async () => {
    const { result, rerender, renders } = setup({ mealType: 'lunch', enabled: true });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    const before = renders.length;

    rerender({ mealType: 'dinner', enabled: true });

    const firstForDinner = renders.slice(before).find((render) => render.mealType === 'dinner');
    expect(firstForDinner).toEqual({ mealType: 'dinner', isLoading: true, ids: null });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.foods?.map((food) => food.id)).toEqual(['dinner-food']);
  });

  it('falls back to the overall favourites when that meal has none', async () => {
    service.getMostEatenFoodsByMealType.mockResolvedValue([]);

    const { result } = setup({ mealType: 'snack', enabled: true });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.foods?.map((food) => food.id)).toEqual(['overall']);
    expect(result.current.titleKey).toBe('foodSearch.yourFavoriteFoods');
  });

  it('reads nothing and reports nothing while disabled', () => {
    const { result } = setup({ mealType: 'lunch', enabled: false });

    expect(result.current).toEqual({ titleKey: null, foods: null, isLoading: false });
    expect(service.getMostEatenFoodsByMealType).not.toHaveBeenCalled();
  });

  it('settles with an empty list when the read fails', async () => {
    service.getMostEatenFoodsByMealType.mockRejectedValue(new Error('db down'));

    const { result } = setup({ mealType: 'lunch', enabled: true });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.titleKey).toBe('foodSearch.commonFoods');
    expect(result.current.foods).toEqual([]);
    expect(handleError).toHaveBeenCalledWith(new Error('db down'), 'useSuggestedFoods.load', {
      showSnackbar: false,
    });
  });
});
