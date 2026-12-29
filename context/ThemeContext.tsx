import { colorScheme, vars } from 'nativewind';
import { ThemeContextProvider } from 'platework/src/provider/ThemeContextProvider';
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from 'react';
import { Platform, useColorScheme, View } from 'react-native';

import { useAppThemeConfig } from '@/components/theme/themeConfig';
import { ThemeTransitionHost } from '@/components/theme/ThemeTransitionHost';
import type { ThemeId, ThemeOption } from '@/constants/settings';
import { useIsHydrated } from '@/hooks/useIsHydrated';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useSettings } from '@/hooks/useSettings';
import { resolveTheme, type Theme } from '@/theme';
import { defaultBackgroundFor, defaultPlatedFor, skinIdOf } from '@/theme.registry';
import { themeCssVariables, themeNativeCssVariables } from '@/theme.tokens';
import { faviconHref, showFavicon } from '@/utils/favicon';
import type { SkinId } from '@/utils/skin';
import {
  getServerThemeMirror,
  getThemeMirror,
  NEW_VISITOR_MIRROR,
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

const SERVER_COLOR_SCHEME = 'light';

function valueForTheme(
  themeId: ThemeId,
  themePreference: ThemeOption,
  isPlated?: boolean | null,
  hasBackground?: boolean | null
): ThemeContextValue {
  return {
    theme: resolveTheme(themeId, { isPlated, hasBackground }),
    themeId,
    themeMode: getThemeMode(themeId),
    themePreference,
  };
}

/** Passes the theme on to `platework`'s components. */
function LibraryTheme({ children }: { children: ReactNode }) {
  const { theme } = useThemeContext();
  const config = useAppThemeConfig();

  return (
    <ThemeContextProvider theme={theme} config={config}>
      {children}
    </ThemeContextProvider>
  );
}

export function ThemeProvider({
  children,
  preferMirror = false,
}: {
  children: ReactNode;
  preferMirror?: boolean;
}) {
  const {
    isLoading,
    theme: storedPreference,
    themePlated: storedPlated = null,
    themeBackground: storedBackground = null,
  } = useSettings();
  const storedMirror = useSyncExternalStore(
    subscribeToThemeMirror,
    getThemeMirror,
    getServerThemeMirror
  );
  const mirror = storedMirror ?? (preferMirror && isLoading ? NEW_VISITOR_MIRROR : null);
  const systemColorScheme = useColorScheme();
  const hydrated = useIsHydrated();

  const useMirror = Boolean(mirror && (isLoading || preferMirror));
  const themePreference = useMirror && mirror ? mirror.preference : storedPreference;
  const themePlatedPreference =
    useMirror && mirror && mirror.plated !== undefined ? mirror.plated : storedPlated;
  const themeBackgroundPreference =
    useMirror && mirror && mirror.background !== undefined ? mirror.background : storedBackground;

  const themeId = resolveThemeId(
    themePreference,
    hydrated ? systemColorScheme : SERVER_COLOR_SCHEME
  );
  const isPlated = themePlatedPreference ?? defaultPlatedFor(themeId);
  const hasBackground = themeBackgroundPreference ?? defaultBackgroundFor(themeId);
  const skinId = skinIdOf(themeId, isPlated) as SkinId;

  const value = useMemo(
    () => valueForTheme(themeId, themePreference, isPlated, hasBackground),
    [themeId, themePreference, isPlated, hasBackground]
  );

  useEffect(() => {
    if (isLoading && !storedMirror) {
      return;
    }

    recordResolvedTheme(
      themePreference,
      themeId,
      skinId,
      themePlatedPreference,
      themeBackgroundPreference
    );
  }, [
    isLoading,
    storedMirror,
    skinId,
    themeBackgroundPreference,
    themeId,
    themePlatedPreference,
    themePreference,
  ]);

  useEffect(() => {
    revealThemeTransition();
  }, [themeId, isPlated, hasBackground]);

  useEffect(() => {
    if (!hydrated) {
      return;
    }

    colorScheme.set(
      Platform.OS === 'web' || themePreference !== 'system' ? value.themeMode : 'system'
    );
    return () => colorScheme.set('system');
  }, [hydrated, themePreference, value.themeMode]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined' || !hydrated) {
      return;
    }

    const variables = themeCssVariables[themeId] as CssVariableMap;
    for (const [name, variableValue] of Object.entries(variables)) {
      document.documentElement.style.setProperty(name, String(variableValue));
    }

    document.documentElement.setAttribute('data-theme-id', themeId);
    document.documentElement.setAttribute('data-skin', skinId);
    document.documentElement.setAttribute('data-background', hasBackground ? 'on' : 'off');
  }, [hasBackground, hydrated, skinId, themeId]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !hydrated || (isLoading && !storedMirror)) {
      return;
    }

    showFavicon(faviconHref(themeId, isPlated));
  }, [hydrated, isLoading, isPlated, storedMirror, themeId]);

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
        <LibraryTheme>
          <ThemeTransitionHost>{children}</ThemeTransitionHost>
        </LibraryTheme>
      </View>
    </ThemeContext.Provider>
  );
}

export function ThemeScope({
  children,
  themeId,
  isPlated,
  hasBackground,
  fill = true,
}: {
  children: ReactNode;
  themeId: ThemeId;
  isPlated?: boolean;
  hasBackground?: boolean;
  fill?: boolean;
}) {
  const value = useMemo(
    () => valueForTheme(themeId, themeId, isPlated, hasBackground),
    [themeId, isPlated, hasBackground]
  );
  return (
    <ThemeContext.Provider value={value}>
      <View style={[fill && { flex: 1 }, THEME_VARIABLES[themeId]]}>
        <LibraryTheme>{children}</LibraryTheme>
      </View>
    </ThemeContext.Provider>
  );
}

export function ThemeFreeze({ frozen, children }: { frozen: boolean; children: ReactNode }) {
  const live = useContext(ThemeContext);
  const [held] = useKeyedState(() => live, [frozen]);

  return (
    <ThemeContext.Provider value={frozen ? held : live}>
      <LibraryTheme>{children}</LibraryTheme>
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
