/**
 * @jest-environment jsdom
 */

import { act, renderHook } from '@testing-library/react';
import { AppState } from 'react-native';

import { useClock } from '@/hooks/useClock';

describe('useClock', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('returns the current time rounded down to the tick', () => {
    jest.setSystemTime(new Date(1_000_000 + 4_321));

    const { result } = renderHook(() => useClock(1_000));

    expect(result.current).toBe(1_004_000);
  });

  it('updates after advancing timers by one tick', () => {
    jest.setSystemTime(new Date(5_000));

    const { result } = renderHook(() => useClock(1_000));
    expect(result.current).toBe(5_000);

    jest.setSystemTime(new Date(6_200));
    act(() => {
      jest.advanceTimersByTime(1_000);
    });

    expect(result.current).toBe(7_000);
  });

  it('does not update while disabled', () => {
    jest.setSystemTime(new Date(5_000));

    const { result } = renderHook(() => useClock(1_000, false));
    expect(result.current).toBe(5_000);

    jest.setSystemTime(new Date(9_000));
    act(() => {
      jest.advanceTimersByTime(5_000);
    });

    expect(result.current).toBe(5_000);
  });

  it('refreshes when the app becomes active and removes its listener on unmount', () => {
    const remove = jest.fn();
    let listener: ((state: string) => void) | undefined;
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
      listener = handler as (state: string) => void;
      return { remove } as unknown as ReturnType<typeof AppState.addEventListener>;
    });

    jest.setSystemTime(new Date(20_000));
    const { result, unmount } = renderHook(() => useClock(1_000));
    expect(result.current).toBe(20_000);

    jest.setSystemTime(new Date(35_500));
    act(() => {
      listener?.('active');
    });

    expect(result.current).toBe(35_000);

    unmount();
    expect(remove).toHaveBeenCalled();
  });
});
