import { useEffect, useSyncExternalStore } from 'react';

import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { useSettings } from '@/hooks/useSettings';
import { getServerThemeMirror, getThemeMirror, subscribeToThemeMirror } from '@/utils/themeMirror';

export function WebsiteThemeSync(): null {
  const { isLoading, theme, themePlated, themeBackground } = useSettings();
  const mirror = useSyncExternalStore(subscribeToThemeMirror, getThemeMirror, getServerThemeMirror);
  const preference = mirror?.preference;
  const plated = mirror?.plated;
  const background = mirror?.background;

  useEffect(() => {
    if (isLoading || !preference || preference === theme) {
      return;
    }

    SettingsService.set(SETTINGS.theme, preference).catch((error) =>
      console.warn('[WebsiteThemeSync] Failed to save the website theme:', error)
    );
  }, [isLoading, preference, theme]);

  useEffect(() => {
    if (isLoading || typeof plated !== 'boolean' || plated === themePlated) {
      return;
    }

    SettingsService.set(SETTINGS.themePlated, plated).catch((error) =>
      console.warn('[WebsiteThemeSync] Failed to save the website plated style:', error)
    );
  }, [isLoading, plated, themePlated]);

  useEffect(() => {
    if (isLoading || typeof background !== 'boolean' || background === themeBackground) {
      return;
    }

    SettingsService.set(SETTINGS.themeBackground, background).catch((error) =>
      console.warn('[WebsiteThemeSync] Failed to save the website background pattern:', error)
    );
  }, [background, isLoading, themeBackground]);

  return null;
}
