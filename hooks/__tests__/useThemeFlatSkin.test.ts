/**
 * @jest-environment jsdom
 */

import { renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';

import { ThemeProvider } from '@/context/ThemeContext';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

jest.mock('nativewind', () => ({
  __esModule: true,
  colorScheme: { set: jest.fn() },
  vars: (values: Record<string, unknown>) => values,
}));

jest.mock('@/hooks/useSettings', () => ({ useSettings: jest.fn() }));

const mockUseSettings = useSettings as jest.Mock;

function readSkin(flatSkin: boolean) {
  mockUseSettings.mockReturnValue({ isLoading: false, theme: 'kinetic-retro' });
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(ThemeProvider, { flatSkin }, children);

  return renderHook(() => useTheme(), { wrapper }).result.current;
}

describe('ThemeProvider flatSkin', () => {
  it('gives the retro palette its memphis skin by default', () => {
    const theme = readSkin(false);

    expect(isPlated(theme.skin)).toBe(true);
    expect(theme.skin.id).toBe('memphis');
  });

  it('keeps the retro palette but draws it flat for the website', () => {
    const flat = readSkin(true);
    const memphis = readSkin(false);

    expect(isPlated(flat.skin)).toBe(false);
    expect(flat.skin.id).toBe('flat');
    expect(flat.skin.tones).toBeNull();
    expect(flat.colors.accent.primary).toBe(memphis.colors.accent.primary);
    expect(flat.colors.background.card).toBe(memphis.colors.background.card);
  });

  it('reuses one flat theme per palette', () => {
    expect(readSkin(true)).toBe(readSkin(true));
  });
});
