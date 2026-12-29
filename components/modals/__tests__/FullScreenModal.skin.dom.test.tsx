import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { Text } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('lucide-react-native', () => ({ X: () => null, ArrowLeft: () => null }));
jest.mock('@/components/theme/Modal', () => ({
  Modal: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
jest.mock('@/utils/webPhoneFrame', () => ({ useWebModalLayerStyle: () => ({}) }));

const mockedTheme = jest.mocked(useTheme);
const retro = THEMES['kinetic-retro'];
const depth = THEMES['kinetic-depth'];

import { FullScreenModal } from '@/components/modals/FullScreenModal';

jest.mock('react-i18next', () => ({
  ...jest.requireActual('react-i18next'),
  useTranslation: () => ({ t: () => 'Back' }),
}));
jest.mock('platework/src/hooks/useDisplayFont', () => ({
  useDisplayFont: () =>
    jest.requireMock('@/hooks/useTheme').useTheme().skin.displayFont ? { fontStyle: 'italic' } : {},
}));
jest.mock('platework/src/hooks/useScrollFade', () => ({
  useScrollFade: () => ({ scrollProps: {}, FadeIndicator: null }),
}));
jest.mock('@/components/SwipeToReturnWrapper', () => ({
  SwipeToReturnWrapper: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
jest.mock('@/components/BottomButtonWrapper', () => ({
  BottomButtonWrapper: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
jest.mock('@/components/ConfettiOverlay', () => () => null);
jest.mock('platework/src/skin/MemphisBackground', () => ({
  MemphisBackground: ({ surface }: { surface: string }) => (
    <div data-testid="memphis-background" data-surface={surface} />
  ),
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
jest.mock('react-native-keyboard-controller', () => ({
  KeyboardAwareScrollView: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

describe('FullScreenModal skin', () => {
  it.each([depth, retro])('keeps content and back action with $name', (theme) => {
    mockedTheme.mockReturnValue(theme);
    const onClose = jest.fn();
    const { container } = render(
      <FullScreenModal visible title="Title" onClose={onClose} footer={<Text>Footer</Text>}>
        <Text>Body</Text>
      </FullScreenModal>
    );
    const title = screen.getByText('Title');
    expect(screen.getByText('Body')).toBeTruthy();
    expect(screen.getByText('Footer')).toBeTruthy();
    expect(container.querySelector('svg')).toBeNull();
    expect(screen.getByTestId('memphis-background').parentElement?.textContent).toContain('Body');
    expect(screen.getByTestId('memphis-background').dataset.surface).toBe('modal');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    if (theme === retro) {
      expect(title.style.fontStyle).toBe('italic');
      expect(title.nextElementSibling).not.toBeNull();
      expect((title.nextElementSibling as HTMLElement).style.width).toBe('32px');
      expect(title.parentElement?.parentElement?.parentElement?.style.borderBottomWidth).toBe(
        `${retro.skin.outline.strong}px`
      );
      expect(screen.getByText('Footer').parentElement?.style.borderTopWidth).toBe(
        `${retro.skin.outline.strong}px`
      );
      expect(screen.getByText('Footer').parentElement?.style.paddingTop).toBe(
        `${retro.spacing.padding.base}px`
      );
    } else {
      expect(title.style.fontStyle).toBe('');
      expect(title.nextElementSibling).toBeNull();
    }
  });
});
