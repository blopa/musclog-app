import { useEffect, useSyncExternalStore } from 'react';

import { SettingsService } from '@/database/services/SettingsService';
import { useSettings } from '@/hooks/useSettings';
import { getServerThemeMirror, getThemeMirror, subscribeToThemeMirror } from '@/utils/themeMirror';

export function WebsiteThemeSync(): null {
  const { isLoading, theme } = useSettings();
  const mirror = useSyncExternalStore(subscribeToThemeMirror, getThemeMirror, getServerThemeMirror);
  const preference = mirror?.preference;

  useEffect(() => {
    if (isLoading || !preference || preference === theme) {
      return;
    }

    SettingsService.setTheme(preference).catch((error) =>
      console.warn('[WebsiteThemeSync] Failed to save the website theme:', error)
    );
  }, [isLoading, preference, theme]);

  return null;
}
