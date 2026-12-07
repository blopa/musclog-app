import { Platform } from 'react-native';

// Android 13 (API 33) shows its own confirmation whenever an app copies to the clipboard.
const ANDROID_SYSTEM_COPY_CONFIRMATION_API = 33;

export function systemConfirmsCopy(): boolean {
  return (
    Platform.OS === 'android' &&
    typeof Platform.Version === 'number' &&
    Platform.Version >= ANDROID_SYSTEM_COPY_CONFIRMATION_API
  );
}
