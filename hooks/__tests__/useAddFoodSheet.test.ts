/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';

import { SavedForLaterService } from '@/database/services/SavedForLaterService';
import { useAddFoodSheet } from '@/hooks/useAddFoodSheet';
import { handleError } from '@/utils/handleError';

jest.mock('@/database/services/SavedForLaterService', () => ({
  SavedForLaterService: { hasAnyGroups: jest.fn() },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const hasAnyGroups = SavedForLaterService.hasAnyGroups as jest.Mock;
const onMealSelected = jest.fn();

describe('useAddFoodSheet', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    hasAnyGroups.mockResolvedValue(false);
  });

  it('hands every screen the same four rows', () => {
    const { result } = renderHook(() => useAddFoodSheet(false, onMealSelected));

    expect(Object.keys(result.current.rows).sort()).toEqual([
      'hasSavedMeals',
      'onQuickTrackMealPress',
      'onTrackFromSavedPress',
      'onTrackWithExternalAiPress',
    ]);
  });

  it('opens and closes each follow-up modal from its row', () => {
    const { result } = renderHook(() => useAddFoodSheet(false, onMealSelected));

    act(() => result.current.rows.onQuickTrackMealPress('lunch'));
    expect(result.current.quickTrack.visible).toBe(true);
    act(() => result.current.quickTrack.close());
    expect(result.current.quickTrack.visible).toBe(false);

    act(() => result.current.rows.onTrackWithExternalAiPress('lunch'));
    expect(result.current.externalLog.visible).toBe(true);
    act(() => result.current.externalLog.close());
    expect(result.current.externalLog.visible).toBe(false);

    act(() => result.current.rows.onTrackFromSavedPress('lunch'));
    expect(result.current.savedForLater.visible).toBe(true);
    expect(onMealSelected).toHaveBeenCalledTimes(3);
    expect(onMealSelected).toHaveBeenCalledWith('lunch');
    act(() => result.current.savedForLater.close());
    expect(result.current.savedForLater.visible).toBe(false);
  });

  it('offers saved meals only once some exist, and follows a refresh', async () => {
    const { result } = renderHook(() => useAddFoodSheet(false, onMealSelected));

    expect(result.current.rows.hasSavedMeals).toBe(false);

    hasAnyGroups.mockResolvedValue(true);
    await act(async () => {
      await result.current.refreshSavedMeals();
    });

    expect(result.current.rows.hasSavedMeals).toBe(true);
  });

  it('reads the saved meals when it mounts', async () => {
    hasAnyGroups.mockResolvedValue(true);

    const { result } = renderHook(() => useAddFoodSheet(false, onMealSelected));

    await waitFor(() => expect(result.current.rows.hasSavedMeals).toBe(true));
  });

  it('keeps the row hidden and reports a failed read without a snackbar', async () => {
    hasAnyGroups.mockRejectedValue(new Error('db'));

    const { result } = renderHook(() => useAddFoodSheet(false, onMealSelected));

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
  });
});
