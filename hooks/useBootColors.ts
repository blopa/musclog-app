import { darkColors, lightColors, themeColorSetsById } from 'platework/theme/tokens';
import { useSyncExternalStore } from 'react';
import { Platform, useColorScheme } from 'react-native';

import { NEW_INSTALL_LOOK } from '@/theme.registry';
import {
  getServerSettingsMirror,
  getSettingsMirror,
  subscribeToSettingsMirror,
} from '@/utils/settingsMirror';
import { getThemeMirror } from '@/utils/themeMirror';
import { resolveThemeId } from '@/utils/themeSelection';

const MIRRORED_COLORS =
  Platform.OS === 'web'
    ? themeColorSetsById[getThemeMirror()?.themeId ?? NEW_INSTALL_LOOK.themeId]
    : undefined;

const SERVER_COLORS = themeColorSetsById[NEW_INSTALL_LOOK.themeId];

const subscribeToNothing = () => () => {};

export function useBootColors(): typeof darkColors {
  const systemScheme = useColorScheme();
  const settings = useSyncExternalStore(
    subscribeToSettingsMirror,
    getSettingsMirror,
    getServerSettingsMirror
  );
  const mirroredColors = useSyncExternalStore(
    subscribeToNothing,
    () => MIRRORED_COLORS,
    () => SERVER_COLORS
  );
  const systemColors = systemScheme === 'light' ? lightColors : darkColors;

  if (Platform.OS === 'web') {
    return mirroredColors ?? systemColors;
  }

  return settings ? themeColorSetsById[resolveThemeId(settings.theme, systemScheme)] : systemColors;
}
