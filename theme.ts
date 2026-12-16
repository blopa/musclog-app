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
import { RADIUS } from './theme.shape';
import { themeColorsById } from './theme.tokens';
import { resolveSkin, type Skin } from './utils/skin';
import { resolveThemeId } from './utils/themeSelection';

export { addOpacityToHex } from './theme.tokens';

/** JS theme tokens widen gradient arrays to string[]; gradients need non-empty string tuples for RN */
type GradientStops = readonly [string, string, ...string[]];

type FixGradientTokens<T> = {
  [K in keyof T]: T[K] extends readonly unknown[] ? GradientStops : T[K];
};

const staticTokens = {
  typography: {
    fontSize: {
      xxs: 10,
      xs: 12,
      sm: 14,
      base: 16,
      lg: 18,
      xl: 20,
      '40': 40,
      '2xl': 24,
      '3xl': 30,
      '4xl': 36,
      '5xl': 48,
      '6xl': 60,
      '7xl': 80,
      '8xl': 96,
    },

    fontWeight: {
      normal: '400',
      medium: '500',
      semibold: '600',
      bold: '700',
      extrabold: '800',
      black: '900',
    },

    lineHeight: {
      tight: 1.25,
      normal: 1.5,
      relaxed: 1.75,
    },

    letterSpacing: {
      tight: -0.5,
      normal: 0,
      wide: 0.5,
      wider: 1,
      extraWide: 1.5,
    },
  },

  spacing: {
    padding: {
      zero: 0,
      xs: 4,
      sm: 8,
      md: 12,
      base: 16,
      lg: 20,
      xl: 24,
      '2xl': 32,
      '3xl': 48,
      '80': 80,
      '1half': 6,
      '2half': 10,
      '3half': 14,
      '4half': 18,
      '5': 20,
      '6': 24,
      '4xl': 120,
      '5xl': 160,
      xsHalf: 2,
      bottomButton: 165,
    },

    gap: {
      zero: 0,
      xs: 4,
      sm: 8,
      md: 12,
      base: 16,
      lg: 20,
      xl: 24,
      '2xl': 32,
      '3xl': 48,
      '2half': 10,
      '3half': 14,
      '4half': 18,
      '8': 8,
      '1': 1,
      '2': 2,
    },

    margin: {
      zero: 0,
      '2': 2,
      xs: 4,
      '1half': 6,
      sm: 8,
      md: 12,
      base: 16,
      lg: 20,
      xl: 24,
      '2xl': 32,
      '3xl': 48,
      '4xl': 64,
      '5xl': 96,
      '6xl': 112,
      '7xl': 128,
      '8xl': 144,
    },
  },

  borderRadius: {
    ...RADIUS,
    full: 9999,
    xs: RADIUS.tag,
    sm: RADIUS.control,
    md: RADIUS.control,
    lg: RADIUS.card,
    xl: RADIUS.card,
    '2xl': RADIUS.sheet,
    '3xl': RADIUS.sheet,
    '4xl': RADIUS.sheet,
    '2': 2,
    '10': 10,
    '20': 20,
    '125': 125,
    '150': 150,
  },

  borderWidth: {
    none: 0,
    thin: 1,
    medium: 2,
    thick: 3,
    accent: 5,
    thick6: 6,
  },

  offset: {
    glowSmall: -1,
    badge: -8,
    glowMedium: -40,
    glowLarge: -50,
  },

  strokeWidth: {
    none: 0,
    extraThin: 0.5,
    thin: 1,
    medium: 2,
    thick: 3,
  },

  shadowOffset: {
    zero: { width: 0, height: 0 },
    sm: { width: 0, height: 1 },
    md: { width: 0, height: 2 },
    lg: { width: 0, height: 4 },
  },

  shadowOpacity: {
    veryLight: 0.03,
    light: 0.1,
    medium: 0.3,
    mediumHeavy: 0.4,
    medium50: 0.5,
    heavy: 0.8,
    full: 1.0,
  },

  shadowRadius: {
    sm: 2,
    md: 8,
    lg: 10,
    xl: 20,
    '2xl': 40,
  },

  elevation: {
    none: 0,
    sm: 2,
    md: 3,
    lg: 5,
    xl: 8,
    '2xl': 10,
    '3xl': 20,
  },

  zIndex: {
    base: 0,
    aboveBase: 1,
    overlayLow: 5,
    dropdown: 10,
    sticky: 20,
    overlay: 30,
    modal: 40,
    popover: 50,
    tooltip: 100,
    max: 2000,
  },

  iconSize: {
    xs: 14,
    sm: 16,
    md: 18,
    lg: 20,
    xl: 24,
    '2xl': 28,
    '3xl': 32,
    '4xl': 40,
    '5xl': 48,
    '6xl': 64,
    '7xl': 96,
    background: 160,
  },

  size: {
    xs: 4,
    sm: 8,
    md: 12,
    base: 16,
    lg: 20,
    xl: 24,
    '2xl': 32,
    '3xl': 48,
    '4xl': 64,
    '5xl': 80,
    '1': 4,
    '2': 8,
    '3': 12,
    '4': 16,
    '5': 20,
    '6': 24,
    '8': 32,
    '10': 40,
    '12': 48,
    '14': 56,
    '16': 64,
    '18': 72,
    '20': 80,
    '22': 88,
    '24': 96,
    '30': 120,
    '32': 128,
    '40': 160,
    '48': 192,
    '56': 224,
    '64': 256,
    '44': 44,
    '60': 60,
    '96': 96,
    '100': 100,
    '120': 120,
    '150': 150,
    '180': 180,
    '400': 400,
    '480': 480,
    '160': 160,
    '240': 240,
    '250': 250,
    '256': 256,
    '280': 280,
    '300': 300,
    '384': 384,
    half: 2,
    '1half': 6,
    '2half': 10,
    '3half': 14,
  },

  maxWidth: {
    sm: 384,
    md: 416,
    lg: 520,
    '400': 400,
    '480': 480,
  },

  components: {
    button: {
      height: {
        sm: 36,
        md: 44,
        lg: 52,
      },
    },
  },

  aspectRatio: {
    square: 1,
    portrait: 4 / 5,
    landscape: 4 / 3,
  },
} as const;

function createShadows(palette: ThemePalette) {
  return {
    sm: {
      shadowColor: palette.shadow,
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 2,
      elevation: 1,
    },
    md: {
      shadowColor: palette.shadow,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    },
    lg: {
      shadowColor: palette.shadow,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.15,
      shadowRadius: 8,
      elevation: 5,
    },
    accent: {
      shadowColor: palette.accent.primary,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 8,
      elevation: 5,
    },
    none: {
      shadowColor: palette.shadow,
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0,
      shadowRadius: 0,
      elevation: 0,
    },
    radius3: {
      shadowColor: palette.shadow,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.2,
      shadowRadius: 3,
      elevation: 3,
    },
    radius4: {
      shadowColor: palette.shadow,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.3,
      shadowRadius: 4,
      elevation: 3,
    },
    radius8: {
      shadowColor: palette.shadow,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.2,
      shadowRadius: 8,
      elevation: 3,
    },
    radius15: {
      shadowColor: palette.shadow,
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.3,
      shadowRadius: 15,
      elevation: 5,
    },
    radius20: {
      shadowColor: palette.shadow,
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.3,
      shadowRadius: 20,
      elevation: 10,
    },
    radius40: {
      shadowColor: palette.shadow,
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.1,
      shadowRadius: 40,
      elevation: 20,
    },
    slider: {
      shadowColor: palette.shadow,
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.4,
      shadowRadius: 6,
      elevation: 5,
    },
    error: {
      shadowColor: palette.status.error,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 12,
      elevation: 4,
    },
    purpleGlow: {
      shadowColor: palette.status.purple,
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.8,
      shadowRadius: 200,
      elevation: 0,
    },
  };
}

type ThemePalette = (typeof themeColorsById)[ThemeId];

function createTheme(palette: ThemePalette, skin: Skin) {
  return {
    ...staticTokens,
    colors: {
      ...palette,
      gradients: palette.gradients as unknown as FixGradientTokens<typeof palette.gradients>,
    },
    shadows: createShadows(palette),
    skin,
  };
}

export type Theme = ReturnType<typeof createTheme>;

function buildTheme(themeId: ThemeId, isPlated: boolean, hasBackground: boolean): Theme {
  const palette = themeColorsById[themeId];
  const skin = resolveSkin({
    ...THEME_DEFINITIONS[themeId],
    isPlated,
    hasBackground,
  });

  return createTheme(palette, skin);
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
