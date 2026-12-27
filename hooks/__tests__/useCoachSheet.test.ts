import { act, renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';

import { CoachSheetContext, useCoachSheet } from '@/context/CoachSheetContext';

const renderCoachSheet = () => 'sheet';

const withSheet = ({ children }: { children: ReactNode }) =>
  createElement(CoachSheetContext.Provider, { value: renderCoachSheet }, children);

describe('useCoachSheet', () => {
  it('cannot show the coach where nothing provides one', () => {
    const { result } = renderHook(() => useCoachSheet(true));

    expect(result.current.canShowCoach).toBe(false);
  });

  it('opens a sheet over its own host', () => {
    const { result } = renderHook(() => useCoachSheet(true), { wrapper: withSheet });

    expect(result.current.canShowCoach).toBe(true);
    expect(result.current.coachSheet).toBeNull();

    act(() => result.current.showCoach());

    expect(result.current.coachSheet).toBe('sheet');
  });

  it('reveals the coach underneath instead of stacking a second one', () => {
    const revealCoach = jest.fn();
    const { result } = renderHook(() => useCoachSheet(true, revealCoach), { wrapper: withSheet });

    act(() => result.current.showCoach());

    expect(revealCoach).toHaveBeenCalledTimes(1);
    expect(result.current.coachSheet).toBeNull();
  });
});
