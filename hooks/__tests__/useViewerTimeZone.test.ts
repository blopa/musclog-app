import { act, renderHook } from '@testing-library/react';
import { AppState } from 'react-native';

import { useViewerTimeZone, VIEWER_TIME_ZONE_POLL_MS } from '@/hooks/useViewerTimeZone';

let mockKey = 'Europe/Amsterdam|-60';
jest.mock('@/utils/timezone', () => ({
  viewerTimeZoneKey: () => mockKey,
}));

let appStateListener: ((state: string) => void) | undefined;
const mockRemove = jest.fn();

beforeEach(() => {
  jest.useFakeTimers();
  mockKey = 'Europe/Amsterdam|-60';
  appStateListener = undefined;
  mockRemove.mockClear();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    appStateListener = listener as (state: string) => void;
    return { remove: mockRemove } as unknown as ReturnType<typeof AppState.addEventListener>;
  });
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

it('returns the current viewer zone key', () => {
  const { result } = renderHook(() => useViewerTimeZone());
  expect(result.current).toBe('Europe/Amsterdam|-60');
});

it('picks up a zone change after the poll interval', () => {
  const { result } = renderHook(() => useViewerTimeZone());
  mockKey = 'Pacific/Honolulu|600';
  act(() => {
    jest.advanceTimersByTime(VIEWER_TIME_ZONE_POLL_MS);
  });
  expect(result.current).toBe('Pacific/Honolulu|600');
});

it('picks up a zone change when the app becomes active', () => {
  const { result } = renderHook(() => useViewerTimeZone());
  mockKey = 'Pacific/Honolulu|600';
  act(() => appStateListener?.('background'));
  expect(result.current).toBe('Europe/Amsterdam|-60');
  act(() => appStateListener?.('active'));
  expect(result.current).toBe('Pacific/Honolulu|600');
});

it('does not subscribe when disabled', () => {
  const addSpy = AppState.addEventListener as jest.Mock;
  renderHook(() => useViewerTimeZone(false));
  act(() => {
    jest.advanceTimersByTime(VIEWER_TIME_ZONE_POLL_MS * 2);
  });
  expect(addSpy).not.toHaveBeenCalled();
});

it('stops polling and removes the AppState listener on unmount', () => {
  const { unmount } = renderHook(() => useViewerTimeZone());
  unmount();
  expect(mockRemove).toHaveBeenCalledTimes(1);
  expect(jest.getTimerCount()).toBe(0);
});
