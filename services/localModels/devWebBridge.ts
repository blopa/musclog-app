import { Platform } from 'react-native';

export const DEV_LOCAL_MODEL_DEFAULT_URL = 'http://localhost:8080';

export function isDevWebLocalModel(): boolean {
  return Platform.OS === 'web' && __DEV__ && process.env.EXPO_PUBLIC_DEV_LOCAL_MODEL === '1';
}

export function devLocalModelBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_DEV_LOCAL_MODEL_URL?.trim();

  return (configured || DEV_LOCAL_MODEL_DEFAULT_URL).replace(/\/+$/, '');
}
