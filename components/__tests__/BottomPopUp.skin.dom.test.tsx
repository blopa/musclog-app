import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { Pressable, Text } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('react-native-gesture-handler', () => ({
  Gesture: {
    Pan: () => {
      const pan: Record<string, jest.Mock> = {};
      for (const method of [
        'enabled',
        'maxPointers',
        'activeOffsetY',
        'failOffsetY',
        'failOffsetX',
        'onUpdate',
        'onEnd',
        'onFinalize',
      ]) {
        pan[method] = jest.fn(() => pan);
      }
      return pan;
    },
  },
  GestureDetector: ({ children }: { children: ReactNode }) => (
    <div data-testid="sheet-drag-detector">{children}</div>
  ),
  GestureHandlerRootView: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
jest.mock('react-i18next', () => ({
  ...jest.requireActual('react-i18next'),
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('lucide-react-native', () => ({ X: () => null, ArrowLeft: () => null }));
jest.mock('@/components/theme/Modal', () => ({
  Modal: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
jest.mock('@/utils/webPhoneFrame', () => ({ useWebModalLayerStyle: () => ({}) }));
jest.mock('platework/src/skin/MemphisBackground', () => ({
  MemphisBackground: ({ surface }: { surface: string }) => (
    <div data-testid="memphis-background" data-surface={surface} />
  ),
}));

const mockedTheme = jest.mocked(useTheme);
const retro = THEMES['kinetic-retro'];
const depth = THEMES['kinetic-depth'];

import { BottomPopUp } from '@/components/BottomPopUp';

jest.mock('@/hooks/useAppSafeAreaInsets', () => ({
  useAppSafeAreaInsets: () => ({ top: 0, bottom: 0 }),
}));
jest.mock('platework/src/hooks/useIsCramped', () => ({ useIsCramped: () => false }));
jest.mock('platework/src/hooks/useScrollFade', () => ({
  useScrollFade: () => ({
    scrollProps: { testID: 'modal-scroll' },
    FadeIndicator: <div data-testid="scroll-cue" />,
  }),
}));

describe('BottomPopUp skin', () => {
  it('shows a scroll cue beside its owned scroller and above its fixed footer', () => {
    mockedTheme.mockReturnValue(depth);
    render(
      <BottomPopUp visible title="Title" footer={<Text>Save</Text>}>
        <Text>Body</Text>
      </BottomPopUp>
    );
    const scroller = screen.getByTestId('modal-scroll');
    const cue = screen.getByTestId('scroll-cue');
    expect(cue.parentElement).toBe(scroller.parentElement);
    expect(cue.parentElement?.contains(screen.getByText('Save'))).toBe(false);
  });

  it('does not show a cue when the sheet does not own a scroller', () => {
    mockedTheme.mockReturnValue(depth);
    render(
      <BottomPopUp visible title="Title" scrollable={false}>
        <Text>Body</Text>
      </BottomPopUp>
    );
    expect(screen.queryByTestId('scroll-cue')).toBeNull();
    expect(screen.queryByTestId('modal-scroll')).toBeNull();
  });

  it.each([depth, retro])('keeps content and close action with $name', (theme) => {
    mockedTheme.mockReturnValue(theme);
    const onClose = jest.fn();
    const { container } = render(
      <BottomPopUp visible title="Title" onClose={onClose}>
        <Text>Body</Text>
      </BottomPopUp>
    );
    expect(screen.getByText('Title')).toBeTruthy();
    expect(screen.getByText('Body')).toBeTruthy();
    expect(container.querySelector('svg')).toBeNull();
    fireEvent.click(screen.getByRole('button'));
    expect(onClose).toHaveBeenCalledTimes(1);
    const detector = screen.getByTestId('sheet-drag-detector');
    expect(detector.contains(screen.getByTestId('bottom-sheet-drag-handle'))).toBe(true);
    expect(detector.contains(screen.getByText('Body'))).toBe(false);
    expect(detector.contains(screen.getByRole('button'))).toBe(false);
    const surface = screen.queryByTestId('sheet-surface');
    const titleEl = screen.getByText('Title') as HTMLElement;
    const background = screen.queryByTestId('memphis-background');
    if (theme === depth) {
      expect(surface).toBeNull();
      expect(background).toBeNull();
      expect(titleEl.style.fontStyle).toBe('');
    } else {
      expect(titleEl.style.fontStyle).toBe('italic');
      expect(surface?.style.paddingBottom).toBe('0px');
      const face = surface?.firstElementChild?.firstElementChild as HTMLElement;
      const color = document.createElement('div');
      color.style.backgroundColor = retro.skin.tones!.dark.fill;
      expect(face.style.backgroundColor).toBe(color.style.backgroundColor);
      expect(face.style.borderTopWidth).toBe(`${retro.skin.outline.strong}px`);
      expect(face.style.borderBottomWidth).toBe('0px');
      expect(face.style.borderTopColor).toBeTruthy();
      expect(background).toBe(face.firstElementChild);
      expect(background?.dataset.surface).toBe('sheet');
      const handle = screen.getByTestId('bottom-sheet-grip');
      color.style.backgroundColor = retro.skin.tones!.primary.fill;
      expect(handle.style.backgroundColor).toBe(color.style.backgroundColor);
      expect(handle.style.borderTopColor).toBeTruthy();
    }
  });

  it('only adds a drag handle to a dismissible sheet and leaves body actions alone', () => {
    mockedTheme.mockReturnValue(retro);
    const onPress = jest.fn();
    const onClose = jest.fn();
    const body = (
      <Pressable onPress={onPress} accessibilityRole="button">
        <Text>Body action</Text>
      </Pressable>
    );
    const { rerender } = render(
      <BottomPopUp visible title="Title">
        {body}
      </BottomPopUp>
    );
    expect(screen.queryByTestId('sheet-drag-detector')).toBeNull();

    rerender(
      <BottomPopUp visible title="Title" onClose={onClose}>
        {body}
      </BottomPopUp>
    );
    const bodyButton = screen.getByRole('button', { name: 'Body action' });
    expect(screen.getByTestId('sheet-drag-detector').contains(bodyButton)).toBe(false);
    fireEvent.click(bodyButton);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  // A phone gives a sheet with its own scroller an explicit height; a plate that only hugs its
  // content then leaves the `flex-1` body with no room.
  it.each([
    [false, '1'],
    [true, ''],
  ])('grows the plate with the sheet unless it scrolls itself (%s)', (scrollable, flexGrow) => {
    mockedTheme.mockReturnValue(retro);
    render(
      <BottomPopUp visible title="Title" scrollable={scrollable}>
        <Text>Body</Text>
      </BottomPopUp>
    );

    expect(screen.getByTestId('sheet-surface').style.flexGrow).toBe(flexGrow);
  });

  it('renders nestedModals inside the modal outside the scrollable sheet body', () => {
    mockedTheme.mockReturnValue(depth);
    render(
      <BottomPopUp visible title="Title" nestedModals={<Text>Nested</Text>}>
        <Text>Body</Text>
      </BottomPopUp>
    );

    const body = screen.getByText('Body');
    const nested = screen.getByText('Nested');
    expect(body).toBeTruthy();
    expect(nested).toBeTruthy();
    expect(body.parentElement?.contains(nested)).toBe(false);
  });
});
