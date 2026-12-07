import * as LocalAuthentication from 'expo-local-authentication';

import { handleError } from './handleError';

export async function authenticateForDangerousAction(
  promptMessage: string,
  errorContext = 'dangerousActionAuth'
): Promise<boolean> {
  try {
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    const isEnrolled = await LocalAuthentication.isEnrolledAsync();

    if (!hasHardware || !isEnrolled) {
      return true;
    }

    const result = await LocalAuthentication.authenticateAsync({ promptMessage });
    return result.success;
  } catch (error) {
    void handleError(error, errorContext);
    return false;
  }
}
