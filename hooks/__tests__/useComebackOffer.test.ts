/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';

import { type TrackingFocus } from '@/constants/trackingFocus';
import { database } from '@/database/database-instance';
import { ActivityRepository } from '@/database/repositories/ActivityRepository';
import { useComebackOffer } from '@/hooks/useComebackOffer';
import { DEFAULT_COMEBACK_STATE, type ComebackState } from '@/utils/comeback/comebackState';

let mockTablesChanged: () => void = () => undefined;
jest.mock('@/database/database-instance', () => ({
  database: {
    withChangesForTables: jest.fn(() => ({
      subscribe: (next: () => void) => {
        mockTablesChanged = next;
        return { unsubscribe: () => undefined };
      },
    })),
  },
}));
jest.mock('@/database/repositories/ActivityRepository', () => ({
  ActivityRepository: { lastActivity: jest.fn() },
}));

const mockState: { current: ComebackState } = { current: DEFAULT_COMEBACK_STATE };
const mockTrackingFocus: { current: TrackingFocus } = { current: 'both' };
let mockToday = new Date(2026, 8, 20).getTime();
jest.mock('@/hooks/useComebackState', () => ({
  useComebackState: () => ({ state: mockState.current, today: mockToday }),
}));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ trackingFocus: mockTrackingFocus.current }),
}));

const daysAgo = (n: number) => new Date(2026, 8, 20 - n, 12).getTime();

describe('useComebackOffer', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
    jest.setSystemTime(new Date(2026, 8, 20, 12));
    mockState.current = DEFAULT_COMEBACK_STATE;
    mockToday = new Date(2026, 8, 20).getTime();
    mockTrackingFocus.current = 'both';
    mockTablesChanged = () => undefined;
  });

  afterEach(() => jest.useRealTimers());

  it('refreshes activity when the local day advances while Home stays mounted', async () => {
    (ActivityRepository.lastActivity as jest.Mock).mockResolvedValue({
      lastWorkoutAt: daysAgo(2),
      lastFoodAt: daysAgo(1),
      lastWeighInAt: null,
    });
    const { result, rerender } = renderHook(() => useComebackOffer());
    await waitFor(() => expect(result.current.lapse).not.toBeNull());
    const reads = (ActivityRepository.lastActivity as jest.Mock).mock.calls.length;
    mockToday = new Date(2026, 8, 21).getTime();
    jest.setSystemTime(new Date(2026, 8, 21, 12));
    rerender();
    await waitFor(() => expect(ActivityRepository.lastActivity).toHaveBeenCalledTimes(reads + 1));
  });

  it('offers nothing until the first read finishes', () => {
    (ActivityRepository.lastActivity as jest.Mock).mockReturnValue(new Promise(() => {}));
    const { result } = renderHook(() => useComebackOffer());

    expect(result.current.lapse).toBeNull();
    expect(result.current.shouldOffer).toBe(false);
  });

  it('offers to ease back in after a long gap in both areas', async () => {
    (ActivityRepository.lastActivity as jest.Mock).mockResolvedValue({
      lastWorkoutAt: daysAgo(94),
      lastFoodAt: daysAgo(120),
      lastWeighInAt: null,
    });
    const { result } = renderHook(() => useComebackOffer());

    await waitFor(() => expect(result.current.shouldOffer).toBe(true));
    expect(result.current.lapse?.suggestedTrack).toBe('both');
    expect(result.current.daysSinceActivity).toBe(94);
  });

  it('does not offer to someone training every week', async () => {
    (ActivityRepository.lastActivity as jest.Mock).mockResolvedValue({
      lastWorkoutAt: daysAgo(2),
      lastFoodAt: daysAgo(1),
      lastWeighInAt: null,
    });
    const { result } = renderHook(() => useComebackOffer());

    await waitFor(() => expect(result.current.lapse).not.toBeNull());
    expect(result.current.shouldOffer).toBe(false);
  });

  it('stays quiet while a comeback is already running', async () => {
    mockState.current = { ...DEFAULT_COMEBACK_STATE, status: 'active', startedAt: daysAgo(3) };
    (ActivityRepository.lastActivity as jest.Mock).mockResolvedValue({
      lastWorkoutAt: daysAgo(94),
      lastFoodAt: null,
      lastWeighInAt: null,
    });
    const { result } = renderHook(() => useComebackOffer());

    await waitFor(() => expect(result.current.lapse).not.toBeNull());
    expect(result.current.shouldOffer).toBe(false);
  });

  it('reloads reactively when an activity table changes and when refresh is called', async () => {
    (ActivityRepository.lastActivity as jest.Mock).mockResolvedValue({
      lastWorkoutAt: daysAgo(94),
      lastFoodAt: daysAgo(120),
      lastWeighInAt: null,
    });
    const { result } = renderHook(() => useComebackOffer());
    await waitFor(() => expect(result.current.shouldOffer).toBe(true));
    expect(database.withChangesForTables).toHaveBeenCalledWith([
      'workout_logs',
      'nutrition_logs',
      'user_metrics',
      'fasted_days',
    ]);

    (ActivityRepository.lastActivity as jest.Mock).mockResolvedValue({
      lastWorkoutAt: daysAgo(1),
      lastFoodAt: daysAgo(1),
      lastWeighInAt: null,
    });
    act(() => mockTablesChanged());

    await waitFor(() => expect(result.current.shouldOffer).toBe(false));

    (ActivityRepository.lastActivity as jest.Mock).mockResolvedValue({
      lastWorkoutAt: daysAgo(30),
      lastFoodAt: daysAgo(30),
      lastWeighInAt: null,
    });
    await act(() => result.current.refresh());

    await waitFor(() => expect(result.current.shouldOffer).toBe(true));
  });

  it('forwards trackingFocus from settings when detecting a lapse', async () => {
    mockTrackingFocus.current = 'workout';
    (ActivityRepository.lastActivity as jest.Mock).mockResolvedValue({
      lastWorkoutAt: daysAgo(94),
      lastFoodAt: daysAgo(120),
      lastWeighInAt: null,
    });
    const { result } = renderHook(() => useComebackOffer());

    await waitFor(() => expect(result.current.shouldOffer).toBe(true));
    expect(result.current.lapse?.suggestedTrack).toBe('workout');
    expect(result.current.lapse?.foodGapDays).toBeNull();
  });
});
