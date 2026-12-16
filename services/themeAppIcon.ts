import { AppState, type NativeEventSubscription, Platform } from 'react-native';

import { SETTINGS } from '@/constants/settingDefinitions';
import type { ThemeOption } from '@/constants/settings';
import { appIconNameForPreference } from '@/constants/themeAppIcons';
import { SettingsService } from '@/database/services/SettingsService';
import { themeAppIconModule } from '@/modules/theme-app-icon';
import { shouldBadgeAppIcon } from '@/services/supporter/supporterStore';
import { handleError } from '@/utils/handleError';

/**
 * Android only: the icon a theme change asked for, applied the next time the app is
 * backgrounded. `undefined` means nothing is waiting.
 *
 * Switching launcher aliases while the app is in the foreground makes several
 * launchers (Pixel's among them) close the app's task or drop its home-screen
 * shortcut, so the switch waits until the user has left the app anyway.
 */
let pendingAndroidIcon: string | null | undefined;
let backgroundSubscription: NativeEventSubscription | null = null;

async function applyAppIcon(name: string | null): Promise<void> {
  if (!themeAppIconModule) {
    return;
  }

  // iOS shows a system alert on every change, so never "change" to the icon already shown.
  if ((await themeAppIconModule.getAppIcon()) === name) {
    return;
  }

  await themeAppIconModule.setAppIcon(name);
}

function reportFailure(error: unknown): void {
  handleError(error, 'themeAppIcon.apply', { showSnackbar: false });
}

function ensureBackgroundSubscription(): void {
  if (backgroundSubscription) {
    return;
  }

  backgroundSubscription = AppState.addEventListener('change', (state) => {
    if (state !== 'background' || pendingAndroidIcon === undefined) {
      return;
    }

    const name = pendingAndroidIcon;
    pendingAndroidIcon = undefined;
    applyAppIcon(name).catch(reportFailure);
  });
}

async function isShownIcon(name: string | null): Promise<boolean> {
  try {
    return (await themeAppIconModule?.getAppIcon()) === name;
  } catch {
    return false;
  }
}

export async function syncAppIconWithTheme(
  preference: ThemeOption,
  options?: { plated?: boolean | null }
): Promise<boolean> {
  if (!themeAppIconModule) {
    return false;
  }

  const plated =
    options?.plated === undefined
      ? await SettingsService.get(SETTINGS.themePlated)
      : options.plated;
  const name = appIconNameForPreference(preference, {
    badged: await shouldBadgeAppIcon(),
    plated,
  });
  if (Platform.OS === 'android') {
    pendingAndroidIcon = name;
    ensureBackgroundSubscription();
    return !(await isShownIcon(name));
  }

  await applyAppIcon(name).catch(reportFailure);
  return false;
}
