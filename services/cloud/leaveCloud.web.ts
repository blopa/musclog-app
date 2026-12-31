import { turnCloudOff } from './cloudState';

export const forgetCloudCredential = (): Promise<void> => Promise.resolve();

export const leaveCloud = (): Promise<void> => turnCloudOff();
