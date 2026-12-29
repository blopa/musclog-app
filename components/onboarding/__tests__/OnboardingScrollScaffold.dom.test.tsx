import { render, screen } from '@testing-library/react';
import { createRef } from 'react';

import { OnboardingScrollScaffold } from '@/components/onboarding/OnboardingScrollScaffold';

const mockUseScrollFade = jest.fn();

jest.mock('platework/src/hooks/useScrollFade', () => ({
  useScrollFade: (...args: unknown[]) => mockUseScrollFade(...args),
}));
jest.mock('@/components/ScreenLayout', () => ({
  ScreenLayout: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="screen-layout">{children}</div>
  ),
}));
jest.mock('@/components/BottomButtonWrapper', () => ({
  BottomButtonWrapper: ({
    children,
    topAccessory,
  }: {
    children: React.ReactNode;
    topAccessory?: React.ReactNode;
  }) => (
    <div data-testid="footer">
      {children}
      {topAccessory}
    </div>
  ),
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="safe-area">{children}</div>
  ),
}));
jest.mock('react-native-keyboard-controller', () => ({
  KeyboardAwareScrollView: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="keyboard-aware-scroller">{children}</div>
  ),
}));

beforeEach(() => {
  mockUseScrollFade.mockReset();
  mockUseScrollFade.mockReturnValue({
    scrollProps: { ref: { current: null } },
    FadeIndicator: <div data-testid="scroll-cue" />,
    scrollRef: { current: null },
  });
});

describe('OnboardingScrollScaffold', () => {
  it('draws the header, the body, the footer, the overlays and the scroll cue', () => {
    render(
      <OnboardingScrollScaffold
        header={<div>progress</div>}
        footer={<button>Continue</button>}
        overlays={<div>picker</div>}
      >
        <div>body</div>
      </OnboardingScrollScaffold>
    );

    expect(screen.getByText('progress')).toBeTruthy();
    expect(screen.getByText('body')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Continue' })).toBeTruthy();
    expect(screen.getByText('picker')).toBeTruthy();
    expect(screen.getByTestId('scroll-cue')).toBeTruthy();
  });

  it('hands the cue to the footer, so it is placed from the footer itself and never from a measurement', () => {
    render(
      <OnboardingScrollScaffold footer={<button>Continue</button>}>
        <div>body</div>
      </OnboardingScrollScaffold>
    );

    const footer = screen.getByTestId('footer');
    const cue = screen.getByTestId('scroll-cue');

    expect(footer.contains(cue)).toBe(true);
  });

  it('wraps the screen in a safe area unless told otherwise', () => {
    const { rerender } = render(
      <OnboardingScrollScaffold footer={<button>Continue</button>}>
        <div>body</div>
      </OnboardingScrollScaffold>
    );

    expect(screen.getByTestId('safe-area')).toBeTruthy();

    rerender(
      <OnboardingScrollScaffold footer={<button>Continue</button>} safeArea={false}>
        <div>body</div>
      </OnboardingScrollScaffold>
    );

    expect(screen.queryByTestId('safe-area')).toBeNull();
    expect(screen.getByText('body')).toBeTruthy();
  });

  it('scrolls inside a keyboard-aware scroller only when asked', () => {
    const { rerender } = render(
      <OnboardingScrollScaffold footer={<button>Continue</button>}>
        <div>body</div>
      </OnboardingScrollScaffold>
    );

    expect(screen.queryByTestId('keyboard-aware-scroller')).toBeNull();

    rerender(
      <OnboardingScrollScaffold footer={<button>Continue</button>} keyboardAware>
        <div>body</div>
      </OnboardingScrollScaffold>
    );

    expect(screen.getByTestId('keyboard-aware-scroller')).toBeTruthy();
    expect(screen.getByText('body')).toBeTruthy();
  });

  it('draws no footer when the screen has none, and still shows the cue', () => {
    render(
      <OnboardingScrollScaffold>
        <div>body</div>
      </OnboardingScrollScaffold>
    );

    expect(screen.queryByTestId('footer')).toBeNull();
    expect(screen.getByTestId('scroll-cue')).toBeTruthy();
  });

  it('lets a screen keep its own scroll ref', () => {
    const scrollRef = createRef<never>();

    render(
      <OnboardingScrollScaffold footer={<button>Continue</button>} scrollRef={scrollRef}>
        <div>body</div>
      </OnboardingScrollScaffold>
    );

    expect(mockUseScrollFade).toHaveBeenCalledWith(scrollRef);
  });
});
