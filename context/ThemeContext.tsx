import { colorScheme, vars } from 'nativewind';
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from 'react';
import { Platform, useColorScheme, View } from 'react-native';

import { ThemeTransitionHost } from '@/components/theme/ThemeTransitionHost';
import type { ThemeId, ThemeOption } from '@/constants/settings';
import { useSettings } from '@/hooks/useSettings';
import { type Theme, THEMES } from '@/theme';
import { themeCssVariables, themeNativeCssVariables } from '@/theme.tokens';
import { resolveSkin } from '@/utils/skin';
import {
  getServerThemeMirror,
  getThemeMirror,
  recordResolvedTheme,
  subscribeToThemeMirror,
} from '@/utils/themeMirror';
import { getThemeMode, resolveThemeId } from '@/utils/themeSelection';
import { revealThemeTransition } from '@/utils/themeTransition';

type ThemeContextValue = {
  theme: Theme;
  themeId: ThemeId;
  themeMode: 'dark' | 'light';
  themePreference: ThemeOption;
};

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

type CssVariableMap = Record<`--${string}`, string | number>;

const runtimeVariableMaps = Platform.OS === 'web' ? themeCssVariables : themeNativeCssVariables;

// NativeWind's public type only admits CSS strings/numbers, while its native
// runtime consumes pre-parsed RGB channel tuples. Keep that library-boundary
// cast in one adapter instead of leaking it through providers and components.
const THEME_VARIABLES = Object.fromEntries(
  Object.entries(runtimeVariableMaps).map(([themeId, variableMap]) => [
    themeId,
    vars(variableMap as CssVariableMap),
  ])
) as Record<ThemeId, ReturnType<typeof vars>>;

const subscribeToNothing = () => () => {};

function useIsHydrated(): boolean {
  return useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false
  );
}

const flatSkinThemes = new Map<ThemeId, Theme>();

function withFlatSkin(themeId: ThemeId): Theme {
  const cached = flatSkinThemes.get(themeId);
  if (cached) {
    return cached;
  }

  const theme = THEMES[themeId];
  const flat = {
    ...theme,
    skin: resolveSkin('flat', {
      card: theme.colors.background.card,
      ink: theme.colors.text.primary,
      inkSecondary: theme.colors.text.secondary,
    }),
  };
  flatSkinThemes.set(themeId, flat);

  return flat;
}

function valueForTheme(
  themeId: ThemeId,
  themePreference: ThemeOption,
  flatSkin = false
): ThemeContextValue {
  return {
    theme: flatSkin ? withFlatSkin(themeId) : THEMES[themeId],
    themeId,
    themeMode: getThemeMode(themeId),
    themePreference,
  };
}

export function ThemeProvider({
  children,
  preferMirror = false,
  flatSkin = false,
}: {
  children: ReactNode;
  preferMirror?: boolean;
  flatSkin?: boolean;
}) {
  const { isLoading, theme: storedPreference } = useSettings();
  const mirror = useSyncExternalStore(subscribeToThemeMirror, getThemeMirror, getServerThemeMirror);
  const systemColorScheme = useColorScheme();
  const hydrated = useIsHydrated();

  const themePreference =
    mirror && (isLoading || preferMirror) ? mirror.preference : storedPreference;
  const themeId = resolveThemeId(themePreference, systemColorScheme);
  const value = useMemo(
    () => valueForTheme(themeId, themePreference, flatSkin),
    [flatSkin, themeId, themePreference]
  );

  useEffect(() => {
    if (isLoading && !mirror) {
      return;
    }

    recordResolvedTheme(themePreference, themeId);
  }, [isLoading, mirror, themeId, themePreference]);

  useEffect(() => {
    revealThemeTransition();
  }, [themeId]);

  useEffect(() => {
    colorScheme.set(
      Platform.OS === 'web' || themePreference !== 'system' ? value.themeMode : 'system'
    );
    return () => colorScheme.set('system');
  }, [themePreference, value.themeMode]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined' || !hydrated) {
      return;
    }

    const variables = themeCssVariables[themeId] as CssVariableMap;
    for (const [name, variableValue] of Object.entries(variables)) {
      document.documentElement.style.setProperty(name, String(variableValue));
    }

    document.documentElement.setAttribute('data-theme-id', themeId);
  }, [hydrated, themeId]);

  return (
    <ThemeContext.Provider value={value}>
      <View
        style={
          // Never inline the palette on web. The static export renders this View with
          // the default palette (it cannot read the visitor's storage), and an inline
          // value here outranks :root for the whole page, so every statically served
          // page showed the default theme until the bundle loaded and hydrated.
          Platform.OS === 'web'
            ? { flex: 1, minHeight: '100%', width: '100%' }
            : [{ flex: 1 }, THEME_VARIABLES[themeId]]
        }
      >
        <ThemeTransitionHost>{children}</ThemeTransitionHost>
      </View>
    </ThemeContext.Provider>
  );
}

export function ThemeScope({
  children,
  themeId,
  fill = true,
}: {
  children: ReactNode;
  themeId: ThemeId;
  fill?: boolean;
}) {
  const value = useMemo(() => valueForTheme(themeId, themeId), [themeId]);
  return (
    <ThemeContext.Provider value={value}>
      <View style={[fill && { flex: 1 }, THEME_VARIABLES[themeId]]}>{children}</View>
    </ThemeContext.Provider>
  );
}

export function useThemeContextOrNull(): ThemeContextValue | null {
  return useContext(ThemeContext) ?? null;
}

export function useThemeContext(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useThemeContext must be used within a ThemeProvider');
  }

  return context;
}
