import { act, renderHook } from '@testing-library/react';

import { usePressTravel } from '@/components/skin/usePressTravel';

describe('usePressTravel', () => {
  it('moves the progress to 1 on press in and back to 0 on press out', () => {
    const { result } = renderHook(() => usePressTravel());

    expect(result.current.progress.get()).toBe(0);
    act(() => result.current.onPressIn());
    expect(result.current.progress.get()).toBe(1);
    act(() => result.current.onPressOut());
    expect(result.current.progress.get()).toBe(0);
  });

  it('hands back the same handlers between renders', () => {
    const { result, rerender } = renderHook(() => usePressTravel());
    const first = result.current;

    rerender();

    expect(result.current).toBe(first);
  });
});
