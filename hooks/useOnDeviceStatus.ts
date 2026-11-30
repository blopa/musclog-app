import { useEffect, useSyncExternalStore } from 'react';

import {
  getOnDeviceStatusSnapshot,
  refreshOnDeviceStatus,
  subscribeOnDeviceStatus,
} from '@/services/localModels/onDeviceStatusStore';
import type { OnDeviceStatus } from '@/utils/onDeviceStatus';

export function useOnDeviceStatus({ refresh = false }: { refresh?: boolean } = {}): OnDeviceStatus {
  useEffect(() => {
    if (refresh) {
      void refreshOnDeviceStatus();
    }
  }, [refresh]);

  return useSyncExternalStore(
    subscribeOnDeviceStatus,
    getOnDeviceStatusSnapshot,
    getOnDeviceStatusSnapshot
  );
}
