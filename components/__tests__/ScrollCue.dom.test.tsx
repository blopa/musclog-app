import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { useScrollFade } from 'platework/src/hooks/useScrollFade';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('expo-linear-gradient', () => ({
  LinearGradient: () => null,
}));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => {} },
  useTranslation: () => ({ t: (key: string) => key }),
}));

const mockedTheme = jest.mocked(useTheme);

function normalizedColor(color: string) {
  const style = document.createElement('div').style;
  style.backgroundColor = color;
  return style.backgroundColor;
}

function showScrollCue(theme: (typeof THEMES)[keyof typeof THEMES]) {
  mockedTheme.mockReturnValue(theme);
  const hook = renderHook(() => useScrollFade(undefined, 'subtle'));

  act(() => {
    hook.result.current.scrollProps.onLayout({ nativeEvent: { layout: { height: 100 } } });
    hook.result.current.scrollProps.onContentSizeChange(200, 300);
  });

  const view = render(hook.result.current.FadeIndicator);
  return { hook, view };
}

describe('the Retro scroll cue', () => {
  it('resets the saved offset when the scroller is replaced, and shows again when content grows', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-depth']);
    const hook = renderHook(() => useScrollFade(undefined, 'subtle'));
    const layout = (target: number, height = 100) =>
      hook.result.current.scrollProps.onLayout({ nativeEvent: { target, layout: { height } } });
    const scroll = (y: number, contentHeight = 300) =>
      hook.result.current.scrollProps.onScroll({
        nativeEvent: {
          layoutMeasurement: { height: 100 },
          contentOffset: { y },
          contentSize: { height: contentHeight },
        },
      });

    act(() => {
      layout(1);
      hook.result.current.scrollProps.onContentSizeChange(200, 300);
      scroll(200);
    });
    const view = render(hook.result.current.FadeIndicator);
    expect(screen.queryByRole('button', { name: 'common.a11y.scrollDown' })).toBeNull();

    act(() => layout(1));
    view.rerender(hook.result.current.FadeIndicator);
    expect(screen.queryByRole('button', { name: 'common.a11y.scrollDown' })).toBeNull();

    act(() => layout(2));
    view.rerender(hook.result.current.FadeIndicator);
    expect(screen.getByRole('button', { name: 'common.a11y.scrollDown' })).toBeTruthy();

    act(() => {
      hook.result.current.scrollProps.onContentSizeChange(200, 100);
    });
    view.rerender(hook.result.current.FadeIndicator);
    expect(screen.queryByRole('button', { name: 'common.a11y.scrollDown' })).toBeNull();

    act(() => {
      hook.result.current.scrollProps.onContentSizeChange(200, 300);
    });
    view.rerender(hook.result.current.FadeIndicator);
    expect(screen.getByRole('button', { name: 'common.a11y.scrollDown' })).toBeTruthy();
    view.unmount();
  });

  it.each(['kinetic-retro', 'kinetic-retro-light'] as const)(
    'uses the yellow plated button in %s',
    (themeId) => {
      const { view } = showScrollCue(THEMES[themeId]);
      const button = screen.getByRole('button', { name: 'common.a11y.scrollDown' });
      const yellow = THEMES[themeId].skin.tones!.yellow;
      const elements = Array.from(button.querySelectorAll('div'));
      const faceColor = normalizedColor(yellow.fill);
      const plateColor = normalizedColor(yellow.plate);
      const face = elements.find((element) => element.style.backgroundColor === faceColor);
      const plate = elements.find(
        (element) =>
          element.style.backgroundColor === plateColor || element.style.borderColor === plateColor
      );
      const faceShape = elements.find(
        (element) => element.style.borderTopLeftRadius === `${THEMES[themeId].borderRadius.tag}px`
      );

      expect(face).toBeTruthy();
      expect(plate).toBeTruthy();
      expect(faceShape).toBeTruthy();
      view.unmount();
    }
  );

  it('keeps the rounded translucent cue on flat themes and scrolls to the end when tapped', () => {
    const scrollToEnd = jest.fn();
    const { hook, view } = showScrollCue(THEMES['kinetic-depth']);
    hook.result.current.scrollRef.current = { scrollToEnd } as never;

    const button = screen.getByRole('button', { name: 'common.a11y.scrollDown' });
    expect(button.style.borderTopLeftRadius).toBe('12px');
    expect(button.style.backgroundColor).toBe(THEMES['kinetic-depth'].colors.background.ink10);

    fireEvent.click(button);
    expect(scrollToEnd).toHaveBeenCalledWith({ animated: true });

    act(() => {
      hook.result.current.scrollProps.onScroll({
        nativeEvent: {
          layoutMeasurement: { height: 100 },
          contentOffset: { y: 200 },
          contentSize: { height: 300 },
        },
      });
    });
    view.rerender(hook.result.current.FadeIndicator);
    expect(screen.queryByRole('button', { name: 'common.a11y.scrollDown' })).toBeNull();
    view.unmount();
  });
});
