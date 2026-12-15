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
jest.mock('@/components/skin/MemphisBackground', () => ({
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
jest.mock('@/hooks/useIsCramped', () => ({ useIsCramped: () => false }));

describe('BottomPopUp skin', () => {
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
      const handle = face.children[1] as HTMLElement;
      color.style.backgroundColor = retro.skin.tones!.primary.fill;
      expect(handle.style.backgroundColor).toBe(color.style.backgroundColor);
      expect(handle.style.borderTopColor).toBeTruthy();
    }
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
});
