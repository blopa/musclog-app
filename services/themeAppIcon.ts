import { AppState, type NativeEventSubscription, Platform } from 'react-native';

import type { ThemeOption } from '@/constants/settings';
import { appIconNameForPreference } from '@/constants/themeAppIcons';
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
  void handleError(error, 'themeAppIcon.apply', { showSnackbar: false });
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

/** Whether the launcher already shows this icon; an unreadable answer counts as "no". */
async function isShownIcon(name: string | null): Promise<boolean> {
  try {
    return (await themeAppIconModule?.getAppIcon()) === name;
  } catch {
    return false;
  }
}

/**
 * Switch the launcher icon to match a theme, with the supporter badge when the person has one and
 * wants it. Call it only for something the person just did: a theme pick, a supporter purchase or
 * restore, or the badge toggle. Never at boot: the icon cannot follow anything that happens while
 * the app is not running, and iOS alerts on every switch. The `system` preference keeps the default
 * theme's icon. Never throws — a failed switch leaves the old icon and is reported.
 *
 * Resolves `true` when a switch was deferred until the app is next backgrounded (Android), so the
 * caller can say so instead of leaving the person wondering whether it worked.
 */
export async function syncAppIconWithTheme(preference: ThemeOption): Promise<boolean> {
  if (!themeAppIconModule) {
    return false;
  }

  const name = appIconNameForPreference(preference, { badged: await shouldBadgeAppIcon() });
  if (Platform.OS === 'android') {
    pendingAndroidIcon = name;
    ensureBackgroundSubscription();
    return !(await isShownIcon(name));
  }

  await applyAppIcon(name).catch(reportFailure);
  return false;
}
