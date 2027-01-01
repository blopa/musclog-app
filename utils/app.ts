import { reloadAppAsync } from 'expo';
import { router } from 'expo-router';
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
    await reloadAppAsync();
    router.replace('/app');
  } catch {
    router.replace('/app');
  }
}
