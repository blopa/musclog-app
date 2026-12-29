import { renderHook } from '@testing-library/react';
import { Platform, ScrollView } from 'react-native';

import { chipRowScrollView } from '@/components/theme/chipRowScrollView';
import { useAppThemeConfig } from '@/components/theme/themeConfig';
import { THEMES } from '@/theme';

jest.mock('react-native-gesture-handler', () => ({ ScrollView: () => null }));
jest.mock('react-i18next', () => ({
  ...jest.requireActual<typeof import('react-i18next')>('react-i18next'),
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));

const depth = THEMES['kinetic-depth'];
const retro = THEMES['kinetic-retro'];
const GestureScrollView = require('react-native-gesture-handler').ScrollView;

describe('chipRowScrollView', () => {
  const os = Platform.OS;

  afterEach(() => {
    Platform.OS = os;
  });

  it("is React Native's ScrollView on iOS", () => {
    Platform.OS = 'ios';

    expect(chipRowScrollView()).toBe(ScrollView);
  });

  it("is gesture-handler's ScrollView on Android", () => {
    Platform.OS = 'android';

    expect(chipRowScrollView()).toBe(GestureScrollView);
  });

  it.each([
    ['flat', depth],
    ['plated', retro],
  ])('is passed to the %s look', (_look, theme) => {
    Platform.OS = 'android';
    const { result } = renderHook(() => useAppThemeConfig(theme.skin));

    expect(result.current.overrides?.['ChipScroller.ScrollView']).toBe(GestureScrollView);
  });
});
