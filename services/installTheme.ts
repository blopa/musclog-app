import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Application from 'expo-application';
import { Appearance, Platform } from 'react-native';

import { INSTALL_THEME_KEY } from '@/constants/misc';
import { SETTINGS } from '@/constants/settingDefinitions';
import { THEME_IDS, type ThemeId, type ThemeOption } from '@/constants/settings';
import { SettingsService } from '@/database/services/SettingsService';
import { NEW_INSTALL_LOOK } from '@/theme.registry';
import { handleError } from '@/utils/handleError';
import { themeForInstallReferrer } from '@/utils/installReferrerTheme';

const REFERRER_TIMEOUT_MS = 3000;
const NO_THEME = 'none';

let installTheme: ThemeId | null = null;
let isAwaitingSetup = false;

export type InstallLook = {
  theme?: ThemeOption;
  themePlated?: boolean;
  themeBackground?: boolean;
};

export function getInstallLook(): InstallLook {
  if (installTheme) {
    return { theme: installTheme };
  }

  if (!isAwaitingSetup) {
    return {};
  }

  return {
    theme: NEW_INSTALL_LOOK.themeId,
    themePlated: NEW_INSTALL_LOOK.isPlated,
    themeBackground: NEW_INSTALL_LOOK.hasBackground,
  };
}

async function readInstallReferrer(): Promise<string> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Install referrer timed out')), REFERRER_TIMEOUT_MS);
  });

  try {
    return await Promise.race([Application.getInstallReferrerAsync(), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

export async function resolveInstallTheme(): Promise<void> {
  isAwaitingSetup = true;

  if (Platform.OS !== 'android') {
    return;
  }

  try {
    const stored = await AsyncStorage.getItem(INSTALL_THEME_KEY);
    const decision =
      stored ??
      themeForInstallReferrer(await readInstallReferrer(), Appearance.getColorScheme()) ??
      NO_THEME;
    installTheme = THEME_IDS.includes(decision as ThemeId) ? (decision as ThemeId) : null;

    if (stored === null) {
      await AsyncStorage.setItem(INSTALL_THEME_KEY, decision);
    }
  } catch {
    // Sideloads and devices without Google Play reject the referrer call: no decision is stored.
  }
}

export async function persistInstallTheme(): Promise<void> {
  if (!installTheme) {
    return;
  }

  try {
    await SettingsService.setInitialTheme(installTheme);
  } catch (error) {
    handleError(error, 'installTheme.persist', { showSnackbar: false });
  }
}

export async function persistNewInstallLook(): Promise<void> {
  try {
    if (await SettingsService.setInitialTheme(NEW_INSTALL_LOOK.themeId)) {
      await SettingsService.set(SETTINGS.themePlated, NEW_INSTALL_LOOK.isPlated);
      await SettingsService.set(SETTINGS.themeBackground, NEW_INSTALL_LOOK.hasBackground);
    }
  } catch (error) {
    handleError(error, 'installTheme.persistNewInstallLook', { showSnackbar: false });
  }
}
