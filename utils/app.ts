import { reloadAppAsync } from 'expo';
import { router } from 'expo-router';
import * as Updates from 'expo-updates';
import { DevSettings } from 'react-native';

export function isProduction() {
  return !__DEV__;
}

export async function reloadApp() {
  if (!isProduction()) {
    // Under Metro this is the only thing that reliably reloads.
    DevSettings.reload();
    return;
  }

  try {
    if (reloadAppAsync) {
      await reloadAppAsync();
    } else if (Updates.isEnabled) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      await Updates.reloadAsync();
    }

    router.replace('/app');
  } catch {
    router.replace('/app');
  }
}
