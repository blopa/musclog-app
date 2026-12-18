import { useEffect } from 'react';

import { isStaticExport } from '@/constants/platform';
import { waitForDbReady } from '@/database/dbReady';
import { watchRecentlyTrackedMealType } from '@/services/recentMealTypeWatcher';
import { captureBootException } from '@/utils/bootErrorReporting';

export function useRecentMealTypeWatch() {
  useEffect(() => {
    if (isStaticExport) {
      return;
    }

    let stop: (() => void) | undefined;
    let cancelled = false;

    waitForDbReady()
      .then(() => {
        if (!cancelled) {
          stop = watchRecentlyTrackedMealType();
        }
      })
      .catch((error) => captureBootException(error, 'AppBoot.watchRecentlyTrackedMealType'));

    return () => {
      cancelled = true;
      stop?.();
    };
  }, []);
}
