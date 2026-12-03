import { useCallback, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

export function useClock(tickMs: number, enabled = true): number {
  const subscribe = useCallback(
    (onTick: () => void) => {
      if (!enabled) {
        return () => {};
      }

      const intervalId = setInterval(onTick, tickMs);
      const appStateSubscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') {
          onTick();
        }
      });

      return () => {
        clearInterval(intervalId);
        appStateSubscription.remove();
      };
    },
    [enabled, tickMs]
  );

  const getSnapshot = useCallback(() => Math.floor(Date.now() / tickMs) * tickMs, [tickMs]);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
