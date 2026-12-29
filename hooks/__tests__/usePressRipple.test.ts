import { renderHook } from '@testing-library/react';
import { usePressRipple } from 'platework/src/hooks/usePressRipple';
import { Platform } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));

const mockedTheme = jest.mocked(useTheme);
const depth = THEMES['kinetic-depth'];
const originalOs = Platform.OS;

function setPlatform(os: string) {
  Object.defineProperty(Platform, 'OS', { configurable: true, value: os });
}

describe('usePressRipple', () => {
  beforeEach(() => {
    mockedTheme.mockReturnValue(depth);
  });

  afterEach(() => {
    setPlatform(originalOs);
  });

  it('uses the neutral ink colour on Android by default', () => {
    setPlatform('android');
    const { result } = renderHook(() => usePressRipple());

    expect(result.current.android_ripple?.color).toBe(depth.colors.background.ink10);
  });

  it('uses the always-white overlay colour on Android for media', () => {
    setPlatform('android');
    const { result } = renderHook(() => usePressRipple('media'));

    expect(result.current.android_ripple?.color).toBe(depth.colors.overlay.alwaysWhite20);
  });

  it('omits the press delay when asked not to delay', () => {
    setPlatform('android');
    const { result } = renderHook(() => usePressRipple('neutral', { delayed: false }));

    expect(result.current.android_ripple?.color).toBe(depth.colors.background.ink10);
    expect(result.current.unstable_pressDelay).toBeUndefined();
  });

  it.each(['ios', 'web'])('returns no ripple on %s', (os) => {
    setPlatform(os);
    const { result } = renderHook(() => usePressRipple('media'));

    expect(result.current).toEqual({});
  });

  it('keeps the same reference across rerenders with the same theme', () => {
    setPlatform('android');
    const { result, rerender } = renderHook(() => usePressRipple());
    const first = result.current;

    rerender();

    expect(result.current).toBe(first);
  });
});
