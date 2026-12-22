import { useCallback, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { viewerTimeZoneKey } from '@/utils/timezone';

export const VIEWER_TIME_ZONE_POLL_MS = 15_000;

export function useViewerTimeZone(enabled = true): string {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (!enabled) {
        return () => {};
      }

      const intervalId = setInterval(onChange, VIEWER_TIME_ZONE_POLL_MS);
      const appStateSubscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') {
          onChange();
        }
      });

      return () => {
        clearInterval(intervalId);
        appStateSubscription.remove();
      };
    },
    [enabled]
  );

  return useSyncExternalStore(subscribe, viewerTimeZoneKey, viewerTimeZoneKey);
}
