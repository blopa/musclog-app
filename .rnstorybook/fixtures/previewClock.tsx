import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useSyncExternalStore,
} from 'react';
import { AppState } from 'react-native';

const ClockOverride = createContext<number | null>(null);

export function PreviewClock({ now, children }: { now: number; children: ReactNode }) {
  return <ClockOverride.Provider value={now}>{children}</ClockOverride.Provider>;
}

// Mirrors the live clock's interval/app-resume subscription except when a story
// explicitly supplies a controlled time. Nothing outside Storybook uses this module.
export function useClock(tickMs: number, enabled = true): number {
  const override = useContext(ClockOverride);
  const subscribe = useCallback(
    (onTick: () => void) => {
      if (!enabled || override !== null) {
        return () => {};
      }

      const intervalId = setInterval(onTick, tickMs);
      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') {
          onTick();
        }
      });
      return () => {
        clearInterval(intervalId);
        subscription.remove();
      };
    },
    [enabled, override, tickMs]
  );
  const getSnapshot = useCallback(
    () => override ?? Math.floor(Date.now() / tickMs) * tickMs,
    [override, tickMs]
  );
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
