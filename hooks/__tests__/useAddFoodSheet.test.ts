/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';

import type Meal from '@/database/models/Meal';
import { SavedForLaterService } from '@/database/services/SavedForLaterService';
import { useAddFoodSheet } from '@/hooks/useAddFoodSheet';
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
    const { result } = renderHook(() => useAddFoodSheet(false));

    expect(Object.keys(result.current.rows).sort()).toEqual([
      'hasSavedMeals',
      'onFavoriteMealPress',
      'onQuickTrackMealPress',
      'onTrackFromSavedPress',
      'onTrackWithExternalAiPress',
    ]);
  });

  it('holds one follow-up panel with its meal type', () => {
    const { result } = renderHook(() => useAddFoodSheet(false));

    expect(result.current.panel).toBeNull();

    const meal = { id: 'm1' } as Meal;
    act(() => result.current.rows.onFavoriteMealPress(meal, 'dinner'));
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
    const { result } = renderHook(() => useAddFoodSheet(false));

    act(() => result.current.openExternalLog());

    expect(result.current.panel).toEqual({ kind: 'externalLog' });
  });

  it('offers saved meals only once some exist, and follows a refresh', async () => {
    const { result } = renderHook(() => useAddFoodSheet(false));

    expect(result.current.rows.hasSavedMeals).toBe(false);

    hasAnyGroups.mockResolvedValue(true);
    await act(async () => {
      await result.current.refreshSavedMeals();
    });

    expect(result.current.rows.hasSavedMeals).toBe(true);
  });

  it('reads the saved meals when it mounts', async () => {
    hasAnyGroups.mockResolvedValue(true);

    const { result } = renderHook(() => useAddFoodSheet(false));

    await waitFor(() => expect(result.current.rows.hasSavedMeals).toBe(true));
  });

  it('keeps the row hidden and reports a failed read without a snackbar', async () => {
    hasAnyGroups.mockRejectedValue(new Error('db'));

    const { result } = renderHook(() => useAddFoodSheet(false));

    await waitFor(() => expect(handleError).toHaveBeenCalledTimes(1));
    expect(handleError).toHaveBeenCalledWith(expect.any(Error), expect.any(String), {
      showSnackbar: false,
    });
    expect(result.current.rows.hasSavedMeals).toBe(false);
  });

  it('reads the saved meals again each time the sheet opens', async () => {
    const { result, rerender } = renderHook(({ open }) => useAddFoodSheet(open), {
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
