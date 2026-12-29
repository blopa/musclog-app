/**
 * @jest-environment jsdom
 */
import { act, renderHook } from '@testing-library/react';
import { SurfaceColorProvider } from 'platework/src/context/SurfaceColorContext';
import { createElement, type ReactNode } from 'react';

import { useScrollFade } from '@/hooks/useScrollFade';

jest.mock('expo-linear-gradient', () => ({
  LinearGradient: () => null,
}));

jest.mock('lucide-react-native', () => ({
  ChevronDown: () => null,
}));

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

jest.mock('@/theme', () => ({
  addOpacityToHex: jest.requireActual('@/theme.tokens').addOpacityToHex,
}));

jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({
    colors: {
      background: { ink10: '#112233' },
      text: { primary: '#ffffff' },
    },
    skin: jest.requireActual('@/theme.skin').FLAT_SKIN,
  }),
}));

const SURFACE = '#1a2b3c';
const wrapper = ({ children }: { children: ReactNode }) =>
  createElement(SurfaceColorProvider, { color: SURFACE }, children);

describe('useScrollFade', () => {
  it('uses addOpacityToHex(surface, 0) instead of transparent for the gradient start stop', () => {
    const { result } = renderHook(() => useScrollFade(), { wrapper });

    act(() => {
      result.current.scrollProps.onLayout({ nativeEvent: { layout: { height: 200 } } });
      result.current.scrollProps.onContentSizeChange(300, 600);
    });

    const indicator = result.current.FadeIndicator as any;
    const gradientProps = indicator.props.children.props.children[0].props;
    expect(gradientProps.colors).toEqual(['rgba(26, 43, 60, 0)', SURFACE]);
  });

  it('recomputes isAtBottom on onLayout and onContentSizeChange as well as onScroll', () => {
    const { result } = renderHook(() => useScrollFade(), { wrapper });

    act(() => {
      result.current.scrollProps.onLayout({ nativeEvent: { layout: { height: 200 } } });
      result.current.scrollProps.onContentSizeChange(300, 500);
    });
    expect(result.current.FadeIndicator).not.toBeNull();

    act(() => {
      result.current.scrollProps.onScroll({
        nativeEvent: {
          layoutMeasurement: { height: 200 },
          contentOffset: { y: 300 },
          contentSize: { height: 500 },
        },
      });
    });
    expect(result.current.FadeIndicator).toBeNull();

    act(() => {
      result.current.scrollProps.onContentSizeChange(300, 700);
    });
    expect(result.current.FadeIndicator).not.toBeNull();

    act(() => {
      result.current.scrollProps.onLayout({ nativeEvent: { layout: { height: 400 } } });
    });
    expect(result.current.FadeIndicator).toBeNull();
  });
});
