import { useSyncExternalStore } from 'react';

import {
  type CloudState,
  getCloudState,
  isCloudBusy,
  subscribeCloudState,
} from '@/services/cloud/cloudState';

const offAtFirst = () => null;
const idleAtFirst = () => false;

export const useCloudState = (): CloudState | null =>
  useSyncExternalStore(subscribeCloudState, getCloudState, offAtFirst);

export const useIsCloudSyncing = (): boolean =>
  useSyncExternalStore(subscribeCloudState, isCloudBusy, idleAtFirst);
