import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { cancelAnimation, withRepeat } from 'react-native-reanimated';

import { useLoggyClock } from '@/components/loggy/useLoggyClock';
import { ScreenFocusContext } from '@/components/navigation/ScreenFocusContext';

jest.mock('react-native-reanimated', () => {
  const shared = { value: 0 };

  return {
    Easing: { linear: 'linear' },
    cancelAnimation: jest.fn(),
    useSharedValue: () => shared,
    withRepeat: jest.fn(),
    withTiming: jest.fn(),
  };
});

let focused = true;

function Screen({ children }: { children: ReactNode }) {
  return <ScreenFocusContext value={focused}>{children}</ScreenFocusContext>;
}

beforeEach(() => {
  focused = true;
  jest.clearAllMocks();
});

describe('useLoggyClock', () => {
  it('runs outside a tab screen', () => {
    renderHook(() => useLoggyClock(1000));

    expect(withRepeat).toHaveBeenCalledTimes(1);
  });

  it('stays still on a screen that is not showing', () => {
    focused = false;
    renderHook(() => useLoggyClock(1000), { wrapper: Screen });

    expect(withRepeat).not.toHaveBeenCalled();
  });

  it('stops when the screen is left and starts again on return', () => {
    const { rerender } = renderHook(() => useLoggyClock(1000), { wrapper: Screen });
    expect(withRepeat).toHaveBeenCalledTimes(1);

    focused = false;
    rerender();
    expect(cancelAnimation).toHaveBeenCalledTimes(1);
    expect(withRepeat).toHaveBeenCalledTimes(1);

    focused = true;
    rerender();
    expect(withRepeat).toHaveBeenCalledTimes(2);
  });
});
