/**
 * @jest-environment jsdom
 */

import { renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';

import { ThemeProvider } from '@/context/ThemeContext';
import { useSettings } from '@/hooks/useSettings';
import { useTheme, useThemeId, useThemePreference } from '@/hooks/useTheme';
import { setMirroredThemePlated, THEME_MIRROR_STORAGE_KEY } from '@/utils/themeMirror';

jest.mock('nativewind', () => ({
  __esModule: true,
  colorScheme: { set: jest.fn() },
  vars: (values: Record<string, unknown>) => values,
}));

jest.mock('react-native', () => ({
  ...jest.requireActual('react-native-web'),
  useColorScheme: () => 'light',
}));

jest.mock('@/hooks/useSettings', () => ({
  useSettings: jest.fn(),
}));

const website = ({ children }: { children: ReactNode }) =>
  createElement(ThemeProvider, { preferMirror: true }, children);

const app = ({ children }: { children: ReactNode }) => createElement(ThemeProvider, null, children);

const readLook = () => {
  const { skin } = useTheme();

  return {
    id: useThemeId(),
    preference: useThemePreference(),
    skin: skin.id,
    background: skin.hasBackground,
  };
};

describe('a visitor with no stored theme', () => {
  beforeEach(() => {
    (useSettings as jest.Mock).mockReturnValue({ isLoading: true, theme: 'system' });
  });

  it('sees the new-install look on the website, with nothing saved for them', () => {
    const { result } = renderHook(readLook, { wrapper: website });

    expect(result.current).toEqual({
      id: 'kinetic-scope',
      preference: 'kinetic-scope',
      skin: 'plated',
      background: true,
    });
    expect(localStorage.getItem(THEME_MIRROR_STORAGE_KEY)).toBeNull();
  });

  it('leaves the app on its own settings', () => {
    const { result } = renderHook(readLook, { wrapper: app });

    expect(result.current).toMatchObject({ id: 'kinetic-light', skin: 'flat' });
  });

  it('keeps the theme when the visitor turns the plated style off', () => {
    setMirroredThemePlated(false);

    const { result } = renderHook(readLook, { wrapper: website });

    expect(result.current).toEqual({
      id: 'kinetic-scope',
      preference: 'kinetic-scope',
      skin: 'flat',
      background: true,
    });
  });
});
