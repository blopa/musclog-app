/** Storybook-only theme mirror: the real webpage uses localStorage, the catalogue does not. */
import type { SkinId } from 'platework/src/theme/skin';
import { themeCssVariables } from 'platework/theme/tokens';

import type { ThemeId, ThemeOption } from '@/constants/settings';
import { NEW_INSTALL_LOOK, skinIdOf } from '@/theme.registry';
import { createListeners } from '@/utils/createListeners';
import type { ThemeMirror } from '@/utils/themeMirror';

export type { ThemeMirror };
export const THEME_MIRROR_STORAGE_KEY = 'musclog_theme';
export const NEW_VISITOR_MIRROR: ThemeMirror = {
  preference: NEW_INSTALL_LOOK.themeId,
  themeId: NEW_INSTALL_LOOK.themeId,
  skinId: skinIdOf(NEW_INSTALL_LOOK.themeId, NEW_INSTALL_LOOK.isPlated) as SkinId,
  variables: themeCssVariables[NEW_INSTALL_LOOK.themeId] as Record<string, string>,
  plated: NEW_INSTALL_LOOK.isPlated,
  background: NEW_INSTALL_LOOK.hasBackground,
};

let snapshot: ThemeMirror | null = null;
const { subscribe, notify } = createListeners();

function commit(next: ThemeMirror) {
  if (
    snapshot?.preference === next.preference &&
    snapshot?.themeId === next.themeId &&
    snapshot?.skinId === next.skinId &&
    snapshot?.plated === next.plated &&
    snapshot?.background === next.background
  ) {
    return;
  }

  snapshot = next;
  notify();
}

export const subscribeToThemeMirror = subscribe;
export const getThemeMirror = () => snapshot;
export const getServerThemeMirror = (): ThemeMirror | null => null;

function shownMirror(): ThemeMirror {
  return snapshot ?? NEW_VISITOR_MIRROR;
}

export function setMirroredThemePreference(preference: ThemeOption) {
  commit({ ...shownMirror(), preference });
}

export function setMirroredThemePlated(plated: boolean) {
  commit({ ...shownMirror(), plated });
}

export function setMirroredThemeBackground(background: boolean) {
  commit({ ...shownMirror(), background });
}

export function recordResolvedTheme(
  preference: ThemeOption,
  themeId: ThemeId,
  skinId?: SkinId,
  plated: boolean | null = null,
  background: boolean | null = null
) {
  commit({
    preference,
    themeId,
    skinId,
    variables: themeCssVariables[themeId] as Record<string, string>,
    plated,
    background,
  });
}
