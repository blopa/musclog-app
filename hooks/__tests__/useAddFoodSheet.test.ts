/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';

import type Meal from '@/database/models/Meal';
import { SavedForLaterService } from '@/database/services/SavedForLaterService';
import { ADD_FOOD_SHEET_REOPEN_MS, useAddFoodSheet } from '@/hooks/useAddFoodSheet';
import { handleError } from '@/utils/handleError';

jest.mock('@/database/services/SavedForLaterService', () => ({
  SavedForLaterService: { hasAnyGroups: jest.fn() },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const hasAnyGroups = SavedForLaterService.hasAnyGroups as jest.Mock;

describe('useAddFoodSheet', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    hasAnyGroups.mockResolvedValue(false);
  });

  it('hands every screen the same sheet actions', () => {
    const { result } = renderHook(() => useAddFoodSheet(false, jest.fn()));

    expect(Object.keys(result.current.rows).sort()).toEqual([
      'hasSavedMeals',
      'onQuickTrackMealPress',
      'onTrackFromSavedPress',
      'onTrackWithExternalAiPress',
    ]);
  });

  it('holds one follow-up panel with its meal type', () => {
    const { result } = renderHook(() => useAddFoodSheet(false, jest.fn()));

    expect(result.current.panel).toBeNull();

    const meal = { id: 'm1' } as Meal;
    act(() => result.current.openFavoriteMeal(meal, 'dinner'));
    expect(result.current.panel).toEqual({ kind: 'favorite', meal, mealType: 'dinner' });

    act(() => result.current.rows.onQuickTrackMealPress('lunch'));
    expect(result.current.panel).toEqual({ kind: 'quickTrack', mealType: 'lunch' });

    act(() => result.current.rows.onTrackWithExternalAiPress('dinner'));
    expect(result.current.panel).toEqual({ kind: 'externalLog', mealType: 'dinner' });

    act(() => result.current.rows.onTrackFromSavedPress('snack'));
    expect(result.current.panel).toEqual({ kind: 'savedForLater', mealType: 'snack' });

    act(() => result.current.closePanel());
    expect(result.current.panel).toBeNull();
  });

  it('opens the external log without a meal type for an incoming link', () => {
    const { result } = renderHook(() => useAddFoodSheet(false, jest.fn()));

    act(() => result.current.openExternalLog());

    expect(result.current.panel).toEqual({ kind: 'externalLog' });
  });

  it('offers saved meals only once some exist, and follows a refresh', async () => {
    const { result } = renderHook(() => useAddFoodSheet(false, jest.fn()));

    expect(result.current.rows.hasSavedMeals).toBe(false);

    hasAnyGroups.mockResolvedValue(true);
    await act(async () => {
      await result.current.refreshSavedMeals();
    });

    expect(result.current.rows.hasSavedMeals).toBe(true);
  });

  it('reads the saved meals when it mounts', async () => {
    hasAnyGroups.mockResolvedValue(true);

    const { result } = renderHook(() => useAddFoodSheet(false, jest.fn()));

    await waitFor(() => expect(result.current.rows.hasSavedMeals).toBe(true));
  });

  it('keeps the row hidden and reports a failed read without a snackbar', async () => {
    hasAnyGroups.mockRejectedValue(new Error('db'));

    const { result } = renderHook(() => useAddFoodSheet(false, jest.fn()));

    await waitFor(() => expect(handleError).toHaveBeenCalledTimes(1));
    expect(handleError).toHaveBeenCalledWith(expect.any(Error), expect.any(String), {
      showSnackbar: false,
    });
    expect(result.current.rows.hasSavedMeals).toBe(false);
  });

  it('reads the saved meals again each time the sheet opens', async () => {
    const { result, rerender } = renderHook(({ open }) => useAddFoodSheet(open, jest.fn()), {
      initialProps: { open: false },
    });

    await waitFor(() => expect(hasAnyGroups).toHaveBeenCalledTimes(1));
    expect(result.current.rows.hasSavedMeals).toBe(false);

    hasAnyGroups.mockResolvedValue(true);
    rerender({ open: true });

    await waitFor(() => expect(result.current.rows.hasSavedMeals).toBe(true));
    expect(hasAnyGroups).toHaveBeenCalledTimes(2);

    rerender({ open: false });
    expect(hasAnyGroups).toHaveBeenCalledTimes(2);
  });
});

describe('returning to the sheet', () => {
  const advance = (ms: number) => {
    act(() => {
      jest.advanceTimersByTime(ms);
    });
  };

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    hasAnyGroups.mockResolvedValue(false);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('reopens a closed quick-track panel with its meal type once the delay has passed', () => {
    const reopen = jest.fn();
    const { result } = renderHook(() => useAddFoodSheet(false, reopen));

    act(() => result.current.rows.onQuickTrackMealPress('lunch'));
    act(() => result.current.closePanel());

    advance(ADD_FOOD_SHEET_REOPEN_MS - 1);
    expect(reopen).not.toHaveBeenCalled();

    advance(1);
    expect(reopen).toHaveBeenCalledTimes(1);
    expect(reopen).toHaveBeenCalledWith('lunch');

    advance(ADD_FOOD_SHEET_REOPEN_MS * 2);
    expect(reopen).toHaveBeenCalledTimes(1);
  });

  it('reopens a closed saved-for-later panel with its meal type', () => {
    const reopen = jest.fn();
    const { result } = renderHook(() => useAddFoodSheet(false, reopen));

    act(() => result.current.rows.onTrackFromSavedPress('breakfast'));
    act(() => result.current.closePanel());

    advance(ADD_FOOD_SHEET_REOPEN_MS);
    expect(reopen).toHaveBeenCalledTimes(1);
    expect(reopen).toHaveBeenCalledWith('breakfast');
  });

  it('reopens a closed external-log panel with its meal type', () => {
    const reopen = jest.fn();
    const { result } = renderHook(() => useAddFoodSheet(false, reopen));

    act(() => result.current.rows.onTrackWithExternalAiPress('dinner'));
    act(() => result.current.closePanel());

    advance(ADD_FOOD_SHEET_REOPEN_MS);
    expect(reopen).toHaveBeenCalledTimes(1);
    expect(reopen).toHaveBeenCalledWith('dinner');
  });

  it('reopens a closed favorite panel with the meal type it was opened for', () => {
    const reopen = jest.fn();
    const { result } = renderHook(() => useAddFoodSheet(false, reopen));
    const meal = { id: 'm1' } as Meal;

    act(() => result.current.openFavoriteMeal(meal, 'snack'));
    act(() => result.current.closePanel());

    advance(ADD_FOOD_SHEET_REOPEN_MS);
    expect(reopen).toHaveBeenCalledTimes(1);
    expect(reopen).toHaveBeenCalledWith('snack');
  });

  it('does not reopen when the panel is completed', () => {
    const reopen = jest.fn();
    const { result } = renderHook(() => useAddFoodSheet(false, reopen));

    act(() => result.current.rows.onQuickTrackMealPress('lunch'));
    act(() => result.current.completePanel());

    expect(result.current.panel).toBeNull();

    advance(ADD_FOOD_SHEET_REOPEN_MS * 2);
    expect(reopen).not.toHaveBeenCalled();
  });

  it('does not reopen after stayClosed, even when the panel is then closed', () => {
    const reopen = jest.fn();
    const { result } = renderHook(() => useAddFoodSheet(false, reopen));

    act(() => result.current.rows.onQuickTrackMealPress('lunch'));
    act(() => result.current.stayClosed());
    act(() => result.current.closePanel());

    advance(ADD_FOOD_SHEET_REOPEN_MS * 2);
    expect(reopen).not.toHaveBeenCalled();
  });

  it('reopens with the meal type of a screen modal opened through withReturn', () => {
    const reopen = jest.fn();
    const open = jest.fn();
    const { result } = renderHook(() => useAddFoodSheet(false, reopen));

    act(() => result.current.withReturn(open)('breakfast'));
    expect(open).toHaveBeenCalledWith('breakfast');

    act(() => result.current.returnToSheet());
    advance(ADD_FOOD_SHEET_REOPEN_MS);
    expect(reopen).toHaveBeenCalledTimes(1);
    expect(reopen).toHaveBeenCalledWith('breakfast');

    act(() => result.current.returnToSheet());
    advance(ADD_FOOD_SHEET_REOPEN_MS * 2);
    expect(reopen).toHaveBeenCalledTimes(1);
  });

  it('does nothing when returning to the sheet with no meal type remembered', () => {
    const reopen = jest.fn();
    const { result } = renderHook(() => useAddFoodSheet(false, reopen));

    act(() => result.current.returnToSheet());

    advance(ADD_FOOD_SHEET_REOPEN_MS * 2);
    expect(reopen).not.toHaveBeenCalled();
  });

  it('does not reopen after an incoming external log, even when an earlier row remembered a meal', () => {
    const reopen = jest.fn();
    const { result } = renderHook(() => useAddFoodSheet(false, reopen));

    act(() => result.current.rows.onQuickTrackMealPress('lunch'));
    act(() => result.current.openExternalLog());
    act(() => result.current.closePanel());

    advance(ADD_FOOD_SHEET_REOPEN_MS * 2);
    expect(reopen).not.toHaveBeenCalled();
  });

  it('reopens with the meal type of the latest opener', () => {
    const reopen = jest.fn();
    const { result } = renderHook(() => useAddFoodSheet(false, reopen));

    act(() => result.current.rows.onQuickTrackMealPress('lunch'));
    act(() => result.current.withReturn(jest.fn())('dinner'));
    act(() => result.current.closePanel());

    advance(ADD_FOOD_SHEET_REOPEN_MS);
    expect(reopen).toHaveBeenCalledTimes(1);
    expect(reopen).toHaveBeenCalledWith('dinner');
  });

  it('never reopens when unmounted before the delay has elapsed', () => {
    const reopen = jest.fn();
    const { result, unmount } = renderHook(() => useAddFoodSheet(false, reopen));

    act(() => result.current.rows.onQuickTrackMealPress('lunch'));
    act(() => result.current.closePanel());
    unmount();

    advance(ADD_FOOD_SHEET_REOPEN_MS * 2);
    expect(reopen).not.toHaveBeenCalled();
  });
});
