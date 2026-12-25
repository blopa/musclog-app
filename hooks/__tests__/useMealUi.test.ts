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

describe('reopening the add food sheet', () => {
  it('reopens unlocked on the chosen meal without touching the preselection', () => {
    const { result } = renderHook(() => useMealUi());

    act(() => {
      result.current.openAddFoodModal();
    });
    act(() => {
      result.current.closeAddFoodModal();
    });
    act(() => {
      result.current.reopenAddFoodModal('dinner');
    });

    expect(result.current.isAddFoodModalVisible).toBe(true);
    expect(result.current.addFoodModalPreselectedMealType).toBeNull();
    expect(result.current.addFoodModalRestoredMealType).toBe('dinner');
    expect(result.current.selectedMealType).toBe('dinner');
  });

  it('reopens a locked sheet still locked on its meal', () => {
    const { result } = renderHook(() => useMealUi());

    act(() => {
      result.current.handleAddFoodToMeal('lunch');
    });
    act(() => {
      result.current.closeAddFoodModal();
    });
    act(() => {
      result.current.reopenAddFoodModal('lunch');
    });

    expect(result.current.addFoodModalPreselectedMealType).toBe('lunch');
    expect(result.current.addFoodModalRestoredMealType).toBe('lunch');
    expect(result.current.isAddFoodModalVisible).toBe(true);
  });

  it('clears the restored meal on a plain open', () => {
    const { result } = renderHook(() => useMealUi());

    act(() => {
      result.current.reopenAddFoodModal('dinner');
    });
    act(() => {
      result.current.closeAddFoodModal();
    });
    act(() => {
      result.current.openAddFoodModal();
    });

    expect(result.current.addFoodModalRestoredMealType).toBeNull();
  });

  it('clears the restored meal when adding food to a meal', () => {
    const { result } = renderHook(() => useMealUi());

    act(() => {
      result.current.reopenAddFoodModal('dinner');
    });
    act(() => {
      result.current.closeAddFoodModal();
    });
    act(() => {
      result.current.handleAddFoodToMeal('snack');
    });

    expect(result.current.addFoodModalRestoredMealType).toBeNull();
    expect(result.current.addFoodModalPreselectedMealType).toBe('snack');
  });

  it('keeps the restored meal when the sheet closes', () => {
    const { result } = renderHook(() => useMealUi());

    act(() => {
      result.current.reopenAddFoodModal('breakfast');
    });
    act(() => {
      result.current.closeAddFoodModal();
    });

    expect(result.current.addFoodModalRestoredMealType).toBe('breakfast');
    expect(result.current.isAddFoodModalVisible).toBe(false);
  });
});

describe('Add food shortcut context', () => {
  it('keeps the filtered menu when returning from a method, then restores all methods on a normal open', () => {
    const { result } = renderHook(() => useMealUi());
    const shortcuts = ['scan', 'search', 'myMeals'] as const;
    act(() => result.current.openAddFoodModal(null, { kind: 'more', shown: shortcuts }));
    expect(result.current.addFoodView).toEqual({ kind: 'more', shown: shortcuts });
    act(() => result.current.closeAddFoodModal());
    act(() => result.current.reopenAddFoodModal('lunch'));
    expect(result.current.addFoodView).toEqual({ kind: 'more', shown: shortcuts });
    expect(result.current.addFoodModalRestoredMealType).toBe('lunch');
    act(() => result.current.closeAddFoodModal());
    act(() => result.current.openAddFoodModal());
    expect(result.current.addFoodView).toEqual({ kind: 'all' });
  });

  it('restores all methods when adding to an explicit meal after More options', () => {
    const { result } = renderHook(() => useMealUi());
    act(() => result.current.openAddFoodModal(null, ['quick', 'planner', 'custom']));
    act(() => result.current.closeAddFoodModal());
    act(() => result.current.handleAddFoodToMeal('dinner'));
    expect(result.current.addFoodView).toEqual({ kind: 'all' });
    expect(result.current.addFoodModalPreselectedMealType).toBe('dinner');
  });
});
