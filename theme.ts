import { createThemeObject } from 'platework/src/theme/createTheme';
import { resolveSkin } from 'platework/src/theme/skin';
import { Appearance } from 'react-native';

import { SETTINGS } from './constants/settingDefinitions';
import { THEME_IDS, type ThemeId } from './constants/settings';
import { SettingsService } from './database/services/SettingsService';
import {
  DEFAULT_THEME_BY_MODE,
  defaultBackgroundFor,
  defaultPlatedFor,
  THEME_DEFINITIONS,
} from './theme.registry';
import { themeColorsById } from './theme.tokens';
import { resolveThemeId } from './utils/themeSelection';

export { addOpacityToHex } from './theme.tokens';

export type Theme = ReturnType<typeof createThemeObject>;

function buildTheme(themeId: ThemeId, isPlated: boolean, hasBackground: boolean): Theme {
  const palette = themeColorsById[themeId];
  const skin = resolveSkin({
    ...THEME_DEFINITIONS[themeId],
    isPlated,
    hasBackground,
  });

  return createThemeObject(palette, skin, THEME_DEFINITIONS[themeId]);
}

export const THEMES = Object.fromEntries(
  THEME_IDS.map((themeId) => [
    themeId,
    buildTheme(themeId, defaultPlatedFor(themeId), defaultBackgroundFor(themeId)),
  ])
) as Record<ThemeId, Theme>;

const resolvedThemeCache = new Map<string, Theme>();

export function resolveTheme(
  themeId: ThemeId,
  overrides?: { isPlated?: boolean | null; hasBackground?: boolean | null }
): Theme {
  const defaultPlated = defaultPlatedFor(themeId);
  const defaultBackground = defaultBackgroundFor(themeId);
  const plated = overrides?.isPlated ?? defaultPlated;
  const background = overrides?.hasBackground ?? defaultBackground;

  if (plated === defaultPlated && background === defaultBackground) {
    return THEMES[themeId];
  }

  const key = `${themeId}:${plated ? 1 : 0}:${background ? 1 : 0}`;
  let cached = resolvedThemeCache.get(key);
  if (!cached) {
    cached = buildTheme(themeId, plated, background);
    resolvedThemeCache.set(key, cached);
  }

  return cached;
}

export const darkTheme = THEMES[DEFAULT_THEME_BY_MODE.dark];
export const lightTheme = THEMES[DEFAULT_THEME_BY_MODE.light];

export type ThemeColors = Theme['colors'];
export type ThemeTypography = Theme['typography'];

export async function getTheme(): Promise<Theme> {
  try {
    const [preference, isPlated, hasBackground] = await Promise.all([
      SettingsService.getThemePreference(),
      SettingsService.get(SETTINGS.themePlated),
      SettingsService.get(SETTINGS.themeBackground),
    ]);
    const themeId = resolveThemeId(preference, Appearance.getColorScheme());
    return resolveTheme(themeId, { isPlated, hasBackground });
  } catch (error) {
    console.error('[Theme] Error fetching theme preference, defaulting to Kinetic Depth:', error);
    return darkTheme;
  }
}

/**
 * Usage Examples:
 *
 * Both of these follow the active theme — NativeWind class colours resolve to the
 * CSS variables that `ThemeProvider` swaps, so either is fine:
 *
 * 1. NativeWind classes (preferred for static styling):
 *    <View className="bg-bg-primary p-base rounded-2xl">
 *    <Text className="text-text-primary text-lg font-semibold">
 *
 * 2. Inline styles, for the colours Tailwind does not expose (status hues,
 *    gradients, washes):
 *    const theme = useTheme();
 *    <View style={{ backgroundColor: theme.colors.background.primary }}>
 */
