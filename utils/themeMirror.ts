import type { SkinId } from 'platework/src/theme/skin';

import type { ThemeId, ThemeOption } from '@/constants/settings';
import { NEW_INSTALL_LOOK, skinIdOf } from '@/theme.registry';
import { themeCssVariables } from '@/theme.tokens';
import { createListeners } from '@/utils/createListeners';

export const THEME_MIRROR_STORAGE_KEY = 'musclog_theme';

export type ThemeMirror = {
  preference: ThemeOption;
  themeId?: ThemeId;
  skinId?: SkinId;
  variables?: Record<string, string>;
  plated?: boolean | null;
  background?: boolean | null;
};

export const NEW_VISITOR_MIRROR: ThemeMirror = {
  preference: NEW_INSTALL_LOOK.themeId,
  themeId: NEW_INSTALL_LOOK.themeId,
  skinId: skinIdOf(NEW_INSTALL_LOOK.themeId, NEW_INSTALL_LOOK.isPlated) as SkinId,
  variables: themeCssVariables[NEW_INSTALL_LOOK.themeId] as Record<string, string>,
  plated: NEW_INSTALL_LOOK.isPlated,
  background: NEW_INSTALL_LOOK.hasBackground,
};

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    // Safari in private mode throws on the property access itself.
    return null;
  }
}

function read(): null | ThemeMirror {
  const raw = storage()?.getItem(THEME_MIRROR_STORAGE_KEY);
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as ThemeMirror;
    return parsed?.preference ? parsed : null;
  } catch {
    return null;
  }
}

let snapshot = read();
const { subscribe, notify } = createListeners();

function commit(next: ThemeMirror): void {
  snapshot = next;

  try {
    storage()?.setItem(THEME_MIRROR_STORAGE_KEY, JSON.stringify(next));
  } catch {}

  notify();
}

export const subscribeToThemeMirror = subscribe;

export function getThemeMirror(): null | ThemeMirror {
  return snapshot;
}

export function getServerThemeMirror(): null {
  return null;
}

function shownMirror(): ThemeMirror {
  return snapshot ?? NEW_VISITOR_MIRROR;
}

export function setMirroredThemePreference(preference: ThemeOption): void {
  commit({ ...shownMirror(), preference });
}

export function setMirroredThemePlated(plated: boolean): void {
  commit({ ...shownMirror(), plated });
}

export function setMirroredThemeBackground(background: boolean): void {
  commit({ ...shownMirror(), background });
}

export function recordResolvedTheme(
  preference: ThemeOption,
  themeId: ThemeId,
  skinId?: SkinId,
  plated: boolean | null = null,
  background: boolean | null = null
): void {
  if (
    snapshot?.preference === preference &&
    snapshot?.themeId === themeId &&
    snapshot?.skinId === skinId &&
    (snapshot?.plated ?? null) === plated &&
    (snapshot?.background ?? null) === background
  ) {
    return;
  }

  const variables = themeCssVariables[themeId] as Record<string, string> | undefined;
  if (!variables) {
    return;
  }

  commit({ preference, themeId, skinId, variables, plated, background });
}
