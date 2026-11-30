import type { ThemeId, ThemeOption } from '@/constants/settings';
import { useThemeContext, useThemeContextOrNull } from '@/context/ThemeContext';
import type { Theme } from '@/theme';

export function useTheme(): Theme {
  return useThemeContext().theme;
}

export function useThemeMode(): 'dark' | 'light' {
  return useThemeContext().themeMode;
}

export function useThemeId(): ThemeId {
  return useThemeContext().themeId;
}

export function useThemeIdOrNull(): ThemeId | null {
  return useThemeContextOrNull()?.themeId ?? null;
}

export function useThemePreference(): ThemeOption {
  return useThemeContext().themePreference;
}
