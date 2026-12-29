/**
 * @jest-environment jsdom
 */

import { fireEvent, render, screen } from '@testing-library/react';
import { HeaderMenuButton } from 'platework/src/components/HeaderMenuButton';
import type { ReactNode } from 'react';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  LANGUAGE_MULTIPLIERS: {},
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('lucide-react-native', () => ({
  __esModule: true,
  MoreVertical: ({ color }: { color?: string }) =>
    require('react').createElement('svg', { 'data-icon': 'MoreVertical', 'data-color': color }),
}));
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);

  return {
    __esModule: true,
    default: host('svg'),
    Path: host('path'),
    Polygon: host('polygon'),
    Rect: host('rect'),
  };
});

const mockedTheme = jest.mocked(useTheme);
const depth = THEMES['kinetic-depth'];
const retro = THEMES['kinetic-retro'];

const iconColor = () =>
  document.querySelector('[data-icon="MoreVertical"]')?.getAttribute('data-color');

describe('HeaderMenuButton', () => {
  it.each([
    ['flat', depth],
    ['plated', retro],
  ])('opens the menu and names itself on the %s skin', (_name, theme) => {
    mockedTheme.mockReturnValue(theme);
    const onPress = jest.fn();
    render(<HeaderMenuButton onPress={onPress} />);

    fireEvent.click(screen.getByLabelText('common.a11y.moreOptions'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('takes a flat ink that the plated key ignores for its own', () => {
    mockedTheme.mockReturnValue(depth);
    const { rerender } = render(<HeaderMenuButton onPress={jest.fn()} />);
    expect(iconColor()).toBe(depth.colors.text.secondary);

    rerender(<HeaderMenuButton onPress={jest.fn()} flatInk={depth.colors.text.primary} />);
    expect(iconColor()).toBe(depth.colors.text.primary);

    mockedTheme.mockReturnValue(retro);
    rerender(<HeaderMenuButton onPress={jest.fn()} flatInk="#123456" />);
    expect(iconColor()).toBe(retro.skin.tones!.dark.ink);
  });
});
