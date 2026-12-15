import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { Platform, Text } from 'react-native';

import { FullScreenModal } from '@/components/modals/FullScreenModal';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

const mockPresented: number[] = [];
let mockNextId = 0;

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('lucide-react-native', () => ({ X: () => null, ArrowLeft: () => null }));
jest.mock('@/components/theme/Modal', () => {
  const { useEffect, useRef } = jest.requireActual('react');

  return {
    Modal: function MockModal({ visible, children }: { visible: boolean; children: ReactNode }) {
      const idRef = useRef(null as number | null);
      if (idRef.current === null) {
        idRef.current = mockNextId++;
      }

      const id = idRef.current as number;
      useEffect(() => {
        if (visible) {
          mockPresented.push(id);
        }
      }, [visible, id]);

      return visible ? <>{children}</> : null;
    },
  };
});
jest.mock('@/utils/webPhoneFrame', () => ({ useWebModalLayerStyle: () => ({}) }));
jest.mock('react-i18next', () => ({
  ...jest.requireActual('react-i18next'),
  useTranslation: () => ({ t: () => 'Back' }),
}));
jest.mock('@/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('@/hooks/useScrollFade', () => ({
  useScrollFade: () => ({ scrollProps: {}, FadeIndicator: null }),
}));
jest.mock('@/components/SwipeToReturnWrapper', () => ({
  SwipeToReturnWrapper: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
jest.mock('@/components/BottomButtonWrapper', () => ({
  BottomButtonWrapper: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
jest.mock('@/components/ConfettiOverlay', () => () => null);
jest.mock('@/components/skin/MemphisBackground', () => ({ MemphisBackground: () => null }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
jest.mock('react-native-keyboard-controller', () => ({
  KeyboardAwareScrollView: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

const originalOs = Platform.OS;

function modal(visible: boolean) {
  return (
    <FullScreenModal visible={visible} title="Title" onClose={jest.fn()}>
      <Text>Body</Text>
    </FullScreenModal>
  );
}

describe('FullScreenModal opening', () => {
  beforeEach(() => {
    jest.mocked(useTheme).mockReturnValue(THEMES['kinetic-depth']);
    mockPresented.length = 0;
    mockNextId = 0;
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => 'android' });
  });

  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => originalOs });
  });

  it('presents the native modal once when it opens, never one it then replaces', () => {
    const { rerender } = render(modal(false));
    rerender(modal(true));

    expect(mockPresented).toHaveLength(1);
  });

  it('gives every open its own modal instance', () => {
    const { rerender } = render(modal(false));
    rerender(modal(true));
    rerender(modal(false));
    rerender(modal(true));

    expect(mockPresented).toHaveLength(2);
    expect(mockPresented[0]).not.toBe(mockPresented[1]);
  });

  it('keeps the same modal while it stays open', () => {
    const { rerender } = render(modal(true));
    rerender(modal(true));

    expect(mockPresented).toHaveLength(1);
  });
});
