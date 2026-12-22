import { useCallback, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { viewerTimeZoneKey } from '@/utils/timezone';

export function useViewerTimeZone(enabled = true): string {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (!enabled) {
        return () => {};
      }

      const appStateSubscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') {
          onChange();
        }
      });

      return () => appStateSubscription.remove();
    },
    [enabled]
  );

  return useSyncExternalStore(subscribe, viewerTimeZoneKey, viewerTimeZoneKey);
}
