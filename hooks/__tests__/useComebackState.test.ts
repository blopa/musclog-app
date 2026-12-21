/**
 * @jest-environment jsdom
 */

import { renderHook } from '@testing-library/react';

import { useComebackState } from '@/hooks/useComebackState';
import { type ComebackState, DEFAULT_COMEBACK_STATE } from '@/utils/comeback/comebackState';

const mockObserved: { value: ComebackState; isLoading: boolean } = {
  value: DEFAULT_COMEBACK_STATE,
  isLoading: true,
};
jest.mock('@/hooks/useObservedSetting', () => ({
  useObservedSetting: () => mockObserved,
}));

const mockToday = new Date(2026, 8, 20).getTime();
jest.mock('@/hooks/useLocalToday', () => ({ useLocalToday: () => mockToday }));

const metWeeks = (count: number) => ({
  durationWeeks: 4,
  outcomes: Array.from({ length: count }, (_, index) => ({
    calendarWeek: index + 1,
    goal: 'workouts' as const,
    done: 2,
    target: 2,
  })),
});

const observe = (state: ComebackState | null, isLoading = false) => {
  mockObserved.value = state ?? DEFAULT_COMEBACK_STATE;
  mockObserved.isLoading = isLoading;
};

describe('useComebackState', () => {
  beforeEach(() => {
    observe(null, true);
  });

  it('is loading while the setting has not been read', () => {
    const { result } = renderHook(() => useComebackState());

    expect(result.current.isLoading).toBe(true);
  });

  it('is none when there is no stored comeback', () => {
    observe(null, false);
    const { result } = renderHook(() => useComebackState());

    expect(result.current.isLoading).toBe(false);
    expect(result.current.phase).toBe('none');
    expect(result.current.week).toBeNull();
    expect(result.current.ramp).toBeNull();
  });

  it('derives the week, phase and ramp from the stored dates', () => {
    observe({
      ...DEFAULT_COMEBACK_STATE,
      status: 'active',
      startedAt: new Date(2026, 8, 8).getTime(),
      answers: { breakLength: '1to3m' },
      adaptive: metWeeks(1),
    });
    const { result } = renderHook(() => useComebackState());

    expect(result.current.week).toBe(2);
    expect(result.current.phase).toBe('ramp');
    expect(result.current.ramp?.targetRir).toBe(3);
  });

  it('reads a comeback whose ramp weeks are all met as graduated', () => {
    observe({
      ...DEFAULT_COMEBACK_STATE,
      status: 'active',
      startedAt: new Date(2026, 5, 1).getTime(),
      adaptive: metWeeks(4),
    });
    const { result } = renderHook(() => useComebackState());

    expect(result.current.phase).toBe('graduated');
    expect(result.current.ramp).toBeNull();
  });

  it('exposes the stored state as read', () => {
    observe({ ...DEFAULT_COMEBACK_STATE, status: 'ended' });
    const { result } = renderHook(() => useComebackState());

    expect(result.current.state.status).toBe('ended');
  });
});
