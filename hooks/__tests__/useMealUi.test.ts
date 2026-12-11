/**
 * @jest-environment jsdom
 */

import { act, renderHook } from '@testing-library/react';

import { useMealUi } from '@/hooks/useMealUi';

describe('useMealUi selected meal type', () => {
  it('starts with no meal type selected', () => {
    const { result } = renderHook(() => useMealUi());

    expect(result.current.selectedMealType).toBeUndefined();
  });

  it('does not remember the meal from a previous open', () => {
    const { result } = renderHook(() => useMealUi());

    act(() => {
      result.current.openAddFoodModal('lunch');
    });
    act(() => {
      result.current.closeAddFoodModal();
    });
    act(() => {
      result.current.openAddFoodModal();
    });

    expect(result.current.selectedMealType).toBeUndefined();
    expect(result.current.addFoodModalPreselectedMealType).toBeNull();
  });

  it('sets the meal type when adding food to a meal', () => {
    const { result } = renderHook(() => useMealUi());

    act(() => {
      result.current.handleAddFoodToMeal('lunch');
    });

    expect(result.current.selectedMealType).toBe('lunch');
    expect(result.current.addFoodModalPreselectedMealType).toBe('lunch');
    expect(result.current.isAddFoodModalVisible).toBe(true);
  });

  it('clears the meal type when asked', () => {
    const { result } = renderHook(() => useMealUi());

    act(() => {
      result.current.openAddFoodModal('dinner');
    });
    act(() => {
      result.current.clearMealType();
    });

    expect(result.current.selectedMealType).toBeUndefined();
  });
});
