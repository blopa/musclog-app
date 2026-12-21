/**
 * @jest-environment jsdom
 */

import { renderHook } from '@testing-library/react';

import { useRestartSlot } from '@/hooks/useRestartSlot';
import { DEFAULT_COMEBACK_STATE, type ComebackState } from '@/utils/comeback/comebackState';
import { detectLapse, type LapseResult } from '@/utils/comeback/lapse';
import type { FreshStartView } from '@/utils/freshStart/types';

const NOW = new Date(2026, 9, 27, 10).getTime();
const mockNow = NOW;
const daysAgo = (days: number) => new Date(2026, 9, 27 - days, 9).getTime();

const lapseSince = (days: number): LapseResult =>
  detectLapse({
    lastWorkoutAt: daysAgo(days),
    lastFoodAt: null,
    lastWeighInAt: null,
    everWorkout: true,
    everFood: false,
    now: NOW,
  });

const freshStart = { view: { kind: 'offer', tracks: ['training'] } as FreshStartView };

const mockFreshStart = { current: freshStart };
const mockComeback: { state: ComebackState; lapse: LapseResult | null } = {
  state: DEFAULT_COMEBACK_STATE,
  lapse: null,
};

jest.mock('@/hooks/useFreshStart', () => ({
  useFreshStart: () => mockFreshStart.current,
}));
jest.mock('@/hooks/useComebackState', () => ({
  useComebackState: () => ({ state: mockComeback.state, today: mockNow }),
}));
jest.mock('@/hooks/useComebackOffer', () => ({
  useComebackOffer: () => ({ lapse: mockComeback.lapse }),
}));

describe('useRestartSlot', () => {
  beforeEach(() => {
    mockFreshStart.current = freshStart;
    mockComeback.state = DEFAULT_COMEBACK_STATE;
    mockComeback.lapse = null;
  });

  it('keeps Comeback when a Comeback is active and not stalled, even with Fresh start visible', () => {
    mockComeback.state = { ...DEFAULT_COMEBACK_STATE, status: 'active', startedAt: daysAgo(20) };
    mockComeback.lapse = lapseSince(1);

    const { result } = renderHook(() => useRestartSlot(true));

    expect(result.current.slot).toBe('comeback');
  });

  it('shows Fresh start when the Comeback is stalled', () => {
    mockComeback.state = { ...DEFAULT_COMEBACK_STATE, status: 'active', startedAt: daysAgo(20) };
    mockComeback.lapse = lapseSince(10);

    const { result } = renderHook(() => useRestartSlot(true));

    expect(result.current.slot).toBe('freshStart');
  });

  it('shows Comeback when Fresh start is hidden and a Comeback is allowed', () => {
    mockFreshStart.current = { view: { kind: 'hidden', tracks: [] } };

    const { result } = renderHook(() => useRestartSlot(true));

    expect(result.current.slot).toBe('comeback');
  });

  it('shows nothing when Fresh start is hidden and no Comeback is allowed', () => {
    mockFreshStart.current = { view: { kind: 'hidden', tracks: [] } };

    const { result } = renderHook(() => useRestartSlot(false));

    expect(result.current.slot).toBeNull();
  });

  it('returns the Fresh start result it read', () => {
    const { result } = renderHook(() => useRestartSlot(false));

    expect(result.current.freshStart).toBe(freshStart);
  });
});
