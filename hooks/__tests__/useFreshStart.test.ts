/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';

import { useFreshStart } from '@/hooks/useFreshStart';
import { dismissFreshStart, joinFreshStart } from '@/services/freshStart';
import { loadCurrentWeeklyGoal, loadFreshStartDays } from '@/services/freshStartData';
import { DEFAULT_COMEBACK_STATE, type ComebackState } from '@/utils/comeback/comebackState';
import { emptyFreshStartState } from '@/utils/freshStart/state';
import type { FreshStartState } from '@/utils/freshStart/types';

jest.mock('expo-router', () => ({
  useFocusEffect: (callback: () => void | (() => void)) => {
    require('react').useEffect(callback, [callback]);
  },
}));
jest.mock('@/services/freshStart', () => ({
  joinFreshStart: jest.fn(),
  dismissFreshStart: jest.fn(),
}));
jest.mock('@/services/freshStartData', () => ({
  loadFreshStartDays: jest.fn(),
  loadCurrentWeeklyGoal: jest.fn(),
}));

let mockToday = new Date(2026, 11, 28).getTime();
let mockFresh: FreshStartState = emptyFreshStartState();
let mockComeback: ComebackState = DEFAULT_COMEBACK_STATE;
let mockLapse: unknown = null;
let mockLocks = { workout: false, nutrition: false };
let mockPending = false;
let mockStalled = false;

jest.mock('@/hooks/useLocalToday', () => ({ useLocalToday: () => mockToday }));
jest.mock('@/hooks/useFreshStartState', () => ({
  useFreshStartState: () => ({ state: mockFresh, isLoading: false }),
}));
jest.mock('@/hooks/useComebackState', () => ({
  useComebackState: () => ({ state: mockComeback }),
}));
jest.mock('@/hooks/useComebackOffer', () => ({ useComebackOffer: () => ({ lapse: mockLapse }) }));
jest.mock('@/utils/comeback/lapse', () => ({ isComebackStalled: () => mockStalled }));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ trackingFocus: 'both', intuitiveEatingMode: false }),
}));
jest.mock('@/context/AppLockContext', () => ({
  useAppLock: () => ({
    isLocked: (scope: 'workout' | 'nutrition') => mockLocks[scope],
    pending: mockPending,
  }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockToday = new Date(2026, 11, 28).getTime();
  mockFresh = emptyFreshStartState();
  mockComeback = DEFAULT_COMEBACK_STATE;
  mockLapse = null;
  mockLocks = { workout: false, nutrition: false };
  mockPending = false;
  mockStalled = false;
  (loadFreshStartDays as jest.Mock).mockResolvedValue({ workoutDayIsos: [], foodDayIsos: [] });
  (loadCurrentWeeklyGoal as jest.Mock).mockResolvedValue(2);
  (joinFreshStart as jest.Mock).mockResolvedValue(mockFresh);
  (dismissFreshStart as jest.Mock).mockResolvedValue(mockFresh);
});

describe('useFreshStart', () => {
  it('is hidden outside the window and loads nothing', async () => {
    mockToday = new Date(2026, 11, 20).getTime();
    const { result } = renderHook(() => useFreshStart());
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.view.kind).toBe('hidden');
    expect(result.current.window).toBeNull();
    expect(loadFreshStartDays).not.toHaveBeenCalled();
  });

  it('stays hidden until the days load, then offers', async () => {
    const { result } = renderHook(() => useFreshStart());

    expect(result.current.view.kind).toBe('hidden');
    await waitFor(() => expect(result.current.view.kind).toBe('offer'));
    expect(result.current.view.tracks).toEqual(['training', 'food']);
    expect(result.current.currentWeeklyGoal).toBe(2);
  });

  it('shows the joined view with progress', async () => {
    mockFresh = {
      seasonYear: 2026,
      status: 'joined',
      joinedAt: new Date(2026, 11, 27).getTime(),
      training: { perWeek: 3, weekdays: [], time: '18:00', remind: false },
      food: null,
    };
    const { result } = renderHook(() => useFreshStart());
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.view.kind).toBe('joined');
    expect(result.current.progress?.tracks[0]?.target).toBe(3);
  });

  it('is hidden while an active Comeback is not stalled, and offers when stalled', async () => {
    mockComeback = { ...DEFAULT_COMEBACK_STATE, status: 'active' };
    const { result, rerender } = renderHook(() => useFreshStart());
    await waitFor(() => expect(loadFreshStartDays).toHaveBeenCalled());
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.view.kind).toBe('hidden');

    mockLapse = { lastActivityAt: 1 };
    mockStalled = true;
    rerender();

    await waitFor(() => expect(result.current.view.kind).toBe('offer'));
  });

  it('is hidden while the lock state is pending', async () => {
    mockPending = true;
    const { result } = renderHook(() => useFreshStart());
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.view.kind).toBe('hidden');
  });

  it('join and dismiss use the season year', async () => {
    const { result } = renderHook(() => useFreshStart());
    await waitFor(() => expect(result.current.view.kind).toBe('offer'));

    await act(async () => {
      void result.current.join({ training: null, food: { daysPerWeek: 5 } });
      void result.current.dismiss();
    });
    await waitFor(() => expect(dismissFreshStart).toHaveBeenCalledWith(2026));

    expect(joinFreshStart).toHaveBeenCalledWith({
      seasonYear: 2026,
      commitment: { training: null, food: { daysPerWeek: 5 } },
    });
    expect(dismissFreshStart).toHaveBeenCalledWith(2026);
  });
});
