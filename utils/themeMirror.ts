import type { ThemeId, ThemeOption } from '@/constants/settings';
import { themeCssVariables } from '@/theme.tokens';
import { createListeners } from '@/utils/createListeners';

export const THEME_MIRROR_STORAGE_KEY = 'musclog_theme';

export type ThemeMirror = {
  preference: ThemeOption;
  themeId?: ThemeId;
  variables?: Record<string, string>;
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

export function setMirroredThemePreference(preference: ThemeOption): void {
  commit({ ...snapshot, preference });
}

export function recordResolvedTheme(preference: ThemeOption, themeId: ThemeId): void {
  if (snapshot?.preference === preference && snapshot?.themeId === themeId) {
    return;
  }

  const variables = themeCssVariables[themeId] as Record<string, string> | undefined;
  if (!variables) {
    return;
  }

  commit({ preference, themeId, variables });
}
