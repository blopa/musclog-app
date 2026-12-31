import * as SecureStore from 'expo-secure-store';

import { isRecord } from '@/utils/isRecord';

export interface CloudCredential {
  token: string;
  phoneId: string;
}

const NAME = 'cloud_credential_v1';
const OPTIONS = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };

export async function readCloudCredential(): Promise<CloudCredential | null> {
  const stored = await SecureStore.getItemAsync(NAME, OPTIONS);

  if (stored === null) {
    return null;
  }

  try {
    const credential: unknown = JSON.parse(stored);

    if (
      isRecord(credential) &&
      typeof credential.token === 'string' &&
      typeof credential.phoneId === 'string'
    ) {
      return { token: credential.token, phoneId: credential.phoneId };
    }
  } catch {
    return null;
  }

  return null;
}

export const saveCloudCredential = (credential: CloudCredential): Promise<void> =>
  SecureStore.setItemAsync(NAME, JSON.stringify(credential), OPTIONS);

export const deleteCloudCredential = (): Promise<void> =>
  SecureStore.deleteItemAsync(NAME, OPTIONS);
