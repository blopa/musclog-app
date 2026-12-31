import { inBackground } from '@/utils/inBackground';

import { cloudClient, CloudError } from './cloudClient';
import {
  type CloudCredential,
  deleteCloudCredential,
  readCloudCredential,
} from './cloudCredential';
import { turnCloudOff } from './cloudState';

async function removeFromAccount({ token, phoneId }: CloudCredential): Promise<void> {
  try {
    await cloudClient.removePhone(token, phoneId);
  } catch (error) {
    if (!(error instanceof CloudError)) {
      throw error;
    }
  }
}

export async function forgetCloudCredential(): Promise<void> {
  const credential = await readCloudCredential();

  if (credential) {
    await deleteCloudCredential();
    inBackground(removeFromAccount(credential), 'cloud.leave');
  }
}

export async function leaveCloud(): Promise<void> {
  await turnCloudOff();
  await forgetCloudCredential();
}
