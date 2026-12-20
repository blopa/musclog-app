/**
 * @jest-environment jsdom
 */

import { renderHook } from '@testing-library/react';
import { AppState } from 'react-native';

import { useComebackReconciliation } from '@/hooks/boot/useComebackReconciliation';
import { refreshComebackProgress } from '@/services/comebackRefresh';

jest.mock('@/services/comebackRefresh', () => ({
  refreshComebackProgress: jest.fn(),
}));

let mockToday = 1_000;
jest.mock('@/hooks/useLocalToday', () => ({ useLocalToday: () => mockToday }));

describe('useComebackReconciliation', () => {
  let listener: ((status: string) => void) | undefined;
  const remove = jest.fn();

  beforeEach(() => {
    jest.mocked(refreshComebackProgress).mockClear();
    remove.mockClear();
    listener = undefined;
    mockToday = 1_000;
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
      listener = handler as (status: string) => void;
      return { remove } as unknown as ReturnType<typeof AppState.addEventListener>;
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('refreshes on mount', () => {
    renderHook(() => useComebackReconciliation());

    expect(refreshComebackProgress).toHaveBeenCalledTimes(1);
    expect(refreshComebackProgress).toHaveBeenCalledWith('useComebackReconciliation');
  });

  it('refreshes again when the app becomes active', () => {
    renderHook(() => useComebackReconciliation());

    listener?.('active');

    expect(refreshComebackProgress).toHaveBeenCalledTimes(2);
  });

  it('does not refresh when the app goes to the background', () => {
    renderHook(() => useComebackReconciliation());

    listener?.('background');

    expect(refreshComebackProgress).toHaveBeenCalledTimes(1);
  });

  it('refreshes when the local day changes', () => {
    const { rerender } = renderHook(() => useComebackReconciliation());

    mockToday = 2_000;
    rerender();

    expect(refreshComebackProgress).toHaveBeenCalledTimes(2);
  });

  it('removes its app state listener on unmount', () => {
    const { unmount } = renderHook(() => useComebackReconciliation());

    unmount();

    expect(remove).toHaveBeenCalledTimes(1);
  });
});
