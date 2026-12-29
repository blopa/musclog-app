import { render, screen } from '@testing-library/react';

import { BarBelowContext } from '@/components/navigation/BarBelowContext';
import { ScreenLayout } from '@/components/ScreenLayout';

jest.mock('@/components/NavigationMenu', () => {
  throw new Error('ScreenLayout must not import NavigationMenu');
});
jest.mock('@/components/CoachContext', () => {
  throw new Error('ScreenLayout must not import CoachContext');
});
jest.mock('@/context/SmartCameraContext', () => {
  throw new Error('ScreenLayout must not import SmartCameraContext');
});
jest.mock('platework/src/skin/MemphisBackground', () => ({
  MemphisBackground: () => <div data-testid="memphis-background" />,
}));
jest.mock('@/hooks/useAppSafeAreaInsets', () => ({
  useAppSafeAreaInsets: () => ({ top: 12, bottom: 20 }),
}));

describe('ScreenLayout', () => {
  it('renders the background and applies safe-area padding without navigation imports', () => {
    const { container } = render(
      <ScreenLayout>
        <div>Screen body</div>
      </ScreenLayout>
    );

    expect(screen.getByText('Screen body')).toBeTruthy();
    expect(screen.getByTestId('memphis-background')).toBeTruthy();
    expect((container.firstElementChild as HTMLElement).style.paddingTop).toBe('12px');
    expect((container.firstElementChild as HTMLElement).style.paddingBottom).toBe('20px');
  });

  it('does not add bottom safe-area padding when a bottom bar is present', () => {
    const { container } = render(
      <ScreenLayout bottomBar={<div>Bottom bar</div>}>
        <div>Screen body</div>
      </ScreenLayout>
    );

    expect(screen.getByText('Bottom bar')).toBeTruthy();
    expect((container.firstElementChild as HTMLElement).style.paddingTop).toBe('12px');
    expect((container.firstElementChild as HTMLElement).style.paddingBottom).toBe('');
  });

  it('does not add it either when the tab navigator draws the bar under the screen', () => {
    const { container } = render(
      <BarBelowContext value>
        <ScreenLayout>
          <div>Screen body</div>
        </ScreenLayout>
      </BarBelowContext>
    );

    expect((container.firstElementChild as HTMLElement).style.paddingBottom).toBe('');
  });
});
