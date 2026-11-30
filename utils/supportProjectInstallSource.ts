import { Platform } from 'react-native';

export const ANDROID_FDROID_INSTALLER = 'org.fdroid.fdroid';

export function isSupportProjectListLinkVisible(
  os: typeof Platform.OS,
  installerPackageName: string
): boolean {
  if (os === 'web') {
    return true;
  }

  if (os === 'android' && installerPackageName === ANDROID_FDROID_INSTALLER) {
    return true;
  }

  return false;
}
