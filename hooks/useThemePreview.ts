import AsyncStorage from '@react-native-async-storage/async-storage';
import { changeThemeAnimated } from 'platework/src/transition/themeTransition';
import { useRef, useState } from 'react';

import { SETTINGS } from '@/constants/settingDefinitions';
import type { ThemeId, ThemeOption } from '@/constants/settings';
import { WHATS_NEW_PREVIOUS_THEME_KEY } from '@/constants/whatsNew';
import { useThemeContext } from '@/context/ThemeContext';
import { SettingsService } from '@/database/services/SettingsService';
import { handleError } from '@/utils/handleError';
import { normalizeThemeOption } from '@/utils/themeSelection';

async function themeBeforePreview(themeId: ThemeId): Promise<ThemeOption> {
  const previous = normalizeThemeOption(await AsyncStorage.getItem(WHATS_NEW_PREVIOUS_THEME_KEY));
  return previous === themeId ? 'system' : previous;
}

export function useThemePreview() {
  const { themePreference } = useThemeContext();
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);

  const setEnabled = async (themeId: ThemeId, enabled: boolean) => {
    if (busy.current || enabled === (themePreference === themeId)) {
      return;
    }

    busy.current = true;
    setSaving(true);
    try {
      if (enabled) {
        await AsyncStorage.setItem(WHATS_NEW_PREVIOUS_THEME_KEY, themePreference);
      }

      const next = enabled ? themeId : await themeBeforePreview(themeId);
      await changeThemeAnimated(() => SettingsService.set(SETTINGS.theme, next));
    } catch (error) {
      handleError(error, 'useThemePreview.setEnabled');
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };

  return { preference: themePreference, saving, setEnabled };
}
