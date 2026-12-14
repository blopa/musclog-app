import { Linking } from 'react-native';

const HEALTH_CONNECT_PACKAGE = 'com.google.android.apps.healthdata';

/** Opens the Play Store page where Health Connect is installed or updated (Android 13 and older). */
export async function openHealthConnectInstall(): Promise<void> {
  try {
    await Linking.openURL(`market://details?id=${HEALTH_CONNECT_PACKAGE}`);
  } catch {
    await Linking.openURL(
      `https://play.google.com/store/apps/details?id=${HEALTH_CONNECT_PACKAGE}`
    );
  }
}
