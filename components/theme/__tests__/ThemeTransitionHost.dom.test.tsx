import { makeImageFromView } from '@shopify/react-native-skia';
import { render } from '@testing-library/react';
import { View } from 'react-native';

import { ThemeTransitionHost } from '@/components/theme/ThemeTransitionHost';
import { changeThemeAnimated } from '@/utils/themeTransition';

jest.unmock('@/components/theme/ThemeTransitionHost');

jest.mock('@shopify/react-native-skia', () => ({
  Canvas: () => null,
  Image: () => null,
  makeImageFromView: jest.fn().mockResolvedValue(null),
}));

jest.mock('react-native', () => ({
  ...jest.requireActual('react-native'),
  AccessibilityInfo: { isReduceMotionEnabled: () => Promise.resolve(false) },
  findNodeHandle: (node: unknown) => node,
}));

function screens(withModal: boolean) {
  return (
    <ThemeTransitionHost>
      <View testID="root-screen" />
      {withModal ? (
        <ThemeTransitionHost>
          <View testID="modal-screen" />
        </ThemeTransitionHost>
      ) : null}
    </ThemeTransitionHost>
  );
}

async function screenshotsOfOneThemeChange(): Promise<string[]> {
  jest.mocked(makeImageFromView).mockClear();
  await changeThemeAnimated(() => Promise.resolve());

  return jest.mocked(makeImageFromView).mock.calls.map(([ref]) => {
    const view = ref.current as unknown as HTMLElement;
    return view.querySelector('[data-testid="root-screen"]') ? 'root' : 'modal';
  });
}

describe('ThemeTransitionHost', () => {
  beforeEach(() => jest.useFakeTimers());

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('screenshots only the modal when the screen and the modal mount together', async () => {
    render(screens(true));

    expect(await screenshotsOfOneThemeChange()).toEqual(['modal']);
  });

  it('screenshots a modal opened later, and the screen again once it closes', async () => {
    const { rerender } = render(screens(false));

    rerender(screens(true));
    expect(await screenshotsOfOneThemeChange()).toEqual(['modal']);

    rerender(screens(false));
    expect(await screenshotsOfOneThemeChange()).toEqual(['root']);
  });
});
