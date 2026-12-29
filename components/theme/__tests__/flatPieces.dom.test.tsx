import { fireEvent, render, renderHook } from '@testing-library/react';
import { Platform, ScrollView, Text, View } from 'react-native';

import { chipRowScrollView } from '@/components/theme/chipRowScrollView';
import { FlatCalendarDayFace } from '@/components/theme/flat/FlatCalendarDayFace';
import { FlatDialogHeaderCloseKey } from '@/components/theme/flat/FlatDialogHeader';
import { FlatOptionsSelectorRow } from '@/components/theme/flat/FlatOptionsSelectorRow';
import { useAppThemeConfig } from '@/components/theme/themeConfig';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('react-native-gesture-handler', () => ({ ScrollView: () => null }));
jest.mock('react-i18next', () => ({
  ...jest.requireActual<typeof import('react-i18next')>('react-i18next'),
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));

const depth = THEMES['kinetic-depth'];
const retro = THEMES['kinetic-retro'];
const GestureScrollView = require('react-native-gesture-handler').ScrollView;

const dayFace = (props: { selected: boolean; disabled: boolean }) => (
  <FlatCalendarDayFace label="5" inMonth isToday={false} {...props} />
);

beforeEach(() => {
  jest.mocked(useTheme).mockReturnValue(depth);
});

describe('flat pieces', () => {
  it('presses the close key only while enabled', () => {
    const onPress = jest.fn();
    const { getByRole, rerender } = render(<FlatDialogHeaderCloseKey onPress={onPress} disabled />);

    fireEvent.click(getByRole('button'));
    expect(onPress).not.toHaveBeenCalled();

    rerender(<FlatDialogHeaderCloseKey onPress={onPress} disabled={false} />);
    fireEvent.click(getByRole('button'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('draws a selector row as a radio that says whether it is checked', () => {
    const { getByRole } = render(
      <FlatOptionsSelectorRow
        option={{
          id: 'a',
          label: 'A',
          description: 'B',
          icon: () => null,
          iconBgColor: depth.colors.accent.primary,
          iconColor: depth.colors.text.onAccent,
        }}
        index={0}
        selected
        showTile
        onPress={jest.fn()}
      />
    );

    expect(getByRole('radio').getAttribute('aria-checked')).toBe('true');
  });

  it.each([
    ['on the accent fill', false, depth.colors.text.onAccent],
    ['greyed when disabled', true, depth.colors.text.secondary],
  ])('draws the selected day %s', (_state, disabled, ink) => {
    const { getByText, getByTestId } = render(
      <>
        {dayFace({ selected: true, disabled })}
        <View testID="fill" style={{ backgroundColor: depth.colors.accent.primary }} />
        <Text testID="ink" style={{ color: ink }}>
          ink
        </Text>
      </>
    );
    const label = getByText('5');

    expect((label.previousElementSibling as HTMLElement).style.backgroundColor).toBe(
      getByTestId('fill').style.backgroundColor
    );
    expect(label.style.color).toBe(getByTestId('ink').style.color);
  });
});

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
