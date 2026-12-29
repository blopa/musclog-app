import type { SkinId } from 'platework/src/theme/skin';
import {
  createThemeMirror,
  type ThemeMirror as StoredThemeMirror,
} from 'platework/src/web/themeMirror';
import { themeCssVariables } from 'platework/theme/tokens';

import type { ThemeId, ThemeOption } from '@/constants/settings';
import { NEW_INSTALL_LOOK, skinIdOf } from '@/theme.registry';

export const THEME_MIRROR_STORAGE_KEY = 'musclog_theme';

export type ThemeMirror = StoredThemeMirror<ThemeOption, ThemeId>;

export const NEW_VISITOR_MIRROR: ThemeMirror = {
  preference: NEW_INSTALL_LOOK.themeId,
  themeId: NEW_INSTALL_LOOK.themeId,
  skinId: skinIdOf(NEW_INSTALL_LOOK.themeId, NEW_INSTALL_LOOK.isPlated) as SkinId,
  variables: themeCssVariables[NEW_INSTALL_LOOK.themeId] as Record<string, string>,
  plated: NEW_INSTALL_LOOK.isPlated,
  background: NEW_INSTALL_LOOK.hasBackground,
};

const mirror = createThemeMirror<ThemeOption, ThemeId>({
  storageKey: THEME_MIRROR_STORAGE_KEY,
  newVisitor: NEW_VISITOR_MIRROR,
  variablesFor: (themeId) => themeCssVariables[themeId] as Record<string, string> | undefined,
});

export const subscribeToThemeMirror = mirror.subscribe;
export const getThemeMirror = mirror.get;
export const getServerThemeMirror = mirror.getServer;
export const setMirroredThemePreference = mirror.setPreference;
export const setMirroredThemePlated = mirror.setPlated;
export const setMirroredThemeBackground = mirror.setBackground;
export const recordResolvedTheme = mirror.record;
