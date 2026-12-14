import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Application from 'expo-application';
import { Appearance, Platform } from 'react-native';

import { INSTALL_THEME_KEY } from '@/constants/misc';
import { THEME_IDS, type ThemeId } from '@/constants/settings';
import { SettingsService } from '@/database/services/SettingsService';
import { handleError } from '@/utils/handleError';
import { themeForInstallReferrer } from '@/utils/installReferrerTheme';

const REFERRER_TIMEOUT_MS = 3000;
const NO_THEME = 'none';

let installTheme: ThemeId | null = null;

export function getInstallTheme(): ThemeId | null {
  return installTheme;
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
