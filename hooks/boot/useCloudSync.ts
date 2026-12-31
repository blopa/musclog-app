import { useEffect, useSyncExternalStore } from 'react';

import { openCloud } from '@/services/cloud/cloudAccount';
import { isCloudOn, subscribeCloudState } from '@/services/cloud/cloudState';
import { startCloudSync } from '@/services/cloud/cloudSync';
import { inBackground } from '@/utils/inBackground';

const isOffAtFirst = () => false;

export function useCloudSync() {
  const isOn = useSyncExternalStore(subscribeCloudState, isCloudOn, isOffAtFirst);

  useEffect(() => inBackground(openCloud(), 'cloud.open'), []);

  useEffect(() => (isOn ? startCloudSync() : undefined), [isOn]);
}
