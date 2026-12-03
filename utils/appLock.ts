import * as LocalAuthentication from 'expo-local-authentication';

import { handleError } from './handleError';

export const isAppLockSupported = true;

export async function canEnableAppLock(): Promise<boolean> {
  try {
    const level = await LocalAuthentication.getEnrolledLevelAsync();

    return level !== LocalAuthentication.SecurityLevel.NONE;
  } catch (error) {
    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    handleError(error, 'appLock.canEnable');

    return false;
  }
}

export async function authenticateToUnlock(promptMessage: string): Promise<boolean> {
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage,
      disableDeviceFallback: false,
    });

    return result.success;
  } catch (error) {
    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    handleError(error, 'appLock.authenticate');

    return false;
  }
}
